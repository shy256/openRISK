@echo off
cd /d "%~dp0"
zig cc -Wall -g0 -Wl,--strip-all -target wasm32-freestanding -O3 -nostdlib -Wl,--no-entry -Wl,--export=seed -Wl,--export=sample -Wl,--export=calc -Wl,--export=__heap_base engine.c -o web/engine.wasm
