#!/usr/bin/env python3
"""PreToolUse (Bash): bloquea la suite e2e entera. CI ya la corre en cada push.

Pasa con un spec o filtro, con --grep/-g, --list o --last-failed, o con E2E_COMPLETA=1 delante (solo si
Kevin la pide). Evita un gasto, no es una barrera: no mira dentro de `bash -c "..."` ni de scripts.
"""
import json
import re
import sys

try:
    cmd = json.load(sys.stdin).get("tool_input", {}).get("command", "")
except ValueError:
    sys.exit(0)

# El cuerpo de un heredoc y lo que va entre comillas es texto, no comandos; una linea partida con \ es una sola.
cmd = re.sub(r"<<-?\s*(['\"]?)(\w+)\1([^\n]*)\n.*?\n\s*\2(?=\n|$)", r"\3", cmd, flags=re.S)
cmd = cmd.replace("\\\n", " ")
cmd = re.sub(r"'[^']*'|\"(?:\\.|[^\"\\])*\"", "TEXTO", cmd)

PREFIJO = r"^\s*[({]?\s*(?:(?:export|env|time|nohup|timeout\s+\S+|\w+=\S*)\s+)*"
PNPM = r"pnpm\s+(?:(?:-w|--workspace-root)\s+)?"
E2E = re.compile(PREFIJO + rf"(?:{PNPM}(?:run\s+)?e2e(?=[\s)}}]|$)|(?:(?:{PNPM}(?:exec\s+)?|npx\s+))?playwright\s+test\b)")
ACOTA = re.compile(r"^(--grep|-g|--list|--last-failed)(=|$)")
# Opciones cuyo valor va suelto detras: ese valor no es un filtro de specs.
CON_VALOR = {"--project", "--workers", "-j", "--reporter", "--retries", "--timeout", "--config", "-c", "--repeat-each"}


def acotado(resto):
    resto = re.sub(r"\d*(?:>>?|<)(?:&\d|\s*\S+)|[(){}]", " ", resto)
    previo = ""
    for arg in resto.split():
        if arg.startswith("#"):
            break
        if ACOTA.match(arg) or (not arg.startswith("-") and arg != "&" and previo not in CON_VALOR):
            return True
        previo = arg
    return False


for tramo in re.split(r"&&|\|\||;|\||\n", cmd):
    hallado = E2E.search(tramo)
    if hallado and "E2E_COMPLETA=1" not in hallado.group() and not acotado(tramo[hallado.end() :]):
        print(
            "Bloqueado: e2e sin spec corre la suite entera, y eso ya lo hace CI en cada push. "
            "Usa `pnpm e2e e2e/<spec>.spec.ts`. Si Kevin pidio la suite completa, "
            "antepon E2E_COMPLETA=1.",
            file=sys.stderr,
        )
        sys.exit(2)
