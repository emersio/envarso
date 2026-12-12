#!/usr/bin/env bash
# Contract check: the webview and the Rust core stay wired end to end.
# Read-only. Exit 1 on any mismatch. Run from anywhere inside the repo.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
fail=0
same() { # label, left, right
  if [ "$2" = "$3" ]; then echo "ok   $1 ($(echo "$2" | grep -c .))"
  else echo "FAIL $1"; diff <(echo "$2") <(echo "$3") | sed -n 's/^[<>]/    &/p'; fail=1; fi
}

# 1. Every command api.js invokes is registered in generate_handler!, and vice versa.
#    Takes the last path segment, so it keeps working after the commands/ split.
js=$(grep -rhoE "invoke\('[a-z_]+'" ui/js | sed -E "s/invoke\('//; s/'//" | sort -u)
rs=$(sed -n '/generate_handler!\[/,/\])/p' src-tauri/src/main.rs | tail -n +2 \
     | grep -oE '[a-z_]+(::[a-z_]+)+' | sed -E 's/.*:://' | sort -u)
same "IPC commands  api.js == generate_handler!" "$js" "$rs"

# 2. The browser-preview mock answers exactly the commands api.js invokes.
mock=$(sed -n '/^const COMMANDS = {/,/^};/p' ui/js/mock.js | grep -oE '^  [a-z_]+:' | sed -E 's/[ :]//g' | sort -u)
same "mock commands mock.js == api.js" "$mock" "$js"

# 3. Every app event Rust emits is listened for in the UI, and vice versa.
rs_ev=$(grep -rhoE 'emit\("[a-z-]+"' src-tauri/src | sed -E 's/emit\("//; s/"//' | sort -u)
js_ev=$(grep -rhoE "onEvent\('[a-z-]+'" ui/js | sed -E "s/onEvent\('//; s/'//" | sort -u)
same "events        emit(...) == onEvent(...)" "$rs_ev" "$js_ev"

# 4. Every static data-act / data-input / data-form value has a handler key somewhere in ui/js.
for attr in act input form; do
  missing=""
  for k in $(grep -rhoE "data-$attr=\"[a-z-]+\"" ui/js | sed -E "s/data-$attr=\"//; s/\"//" | sort -u); do
    grep -rqE "(^|[{,[:space:]])'?$k'?[[:space:]]*:" ui/js || missing="$missing $k"
  done
  [ -z "$missing" ] && echo "ok   data-$attr keys all handled" || { echo "FAIL data-$attr unhandled:$missing"; fail=1; }
done

# 5. Every invoke() passes exactly the keys its command's parameters take, camelCased.
rs_args=$(awk '
  /#\[tauri::command/ { want = 1; next }
  want && /fn [a-z_]+/ { sig = ""; grab = 1; want = 0 }
  grab { sig = sig " " $0; if ($0 ~ /\)/) { grab = 0; print sig } }
' $(git ls-files 'src-tauri/src/*.rs') \
  | sed -E 's/.*fn ([a-z_]+)[^(]*\(([^)]*)\).*/\1 \2/' \
  | while read -r cmd params; do
      echo "$params" | grep -oE "[a-z_][a-z0-9_]*: *[A-Za-z]+" \
        | grep -vE ": *(State|AppHandle|Window|WebviewWindow)$" \
        | sed -E "s/:.*//; s/_([a-z])/\U\1/g; s/^/$cmd /"
    done | sort -u)
js_args=$(grep -rhoE "invoke\('[a-z_]+', \{[^}]*\}" ui/js \
  | sed -E "s/invoke\('([a-z_]+)', \{([^}]*)\}/\1 \2/" \
  | while read -r cmd keys; do
      echo "$keys" | tr ',' '\n' | sed -E "s/:.*//; s/[[:space:]]//g" | grep . | sed "s/^/$cmd /"
    done | sort -u)
same "IPC arguments api.js == command parameters" "$js_args" "$rs_args"
exit $fail
