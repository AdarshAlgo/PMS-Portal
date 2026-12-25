#!/bin/bash
# ==============================================================================
# 🛑 1-CLICK STOPPER FOR PROJECT PROGRESS MONITORING SYSTEM
# Double-click this file in Finder (or run ./Stop_Project.command) to safely
# shut down the running web server and release its port.
# ==============================================================================

cd "$(dirname "$0")" || exit 1
PROJECT_DIR="$(pwd)"

echo "======================================================================"
echo "      🛑 STOPPING PROJECT PROGRESS MONITORING & EVALUATION SYSTEM"
echo "======================================================================"
echo ""

# Determine configured port if .env defines PORT, otherwise check 5001 & 5000
TARGET_PORTS="5001 5000"
if [ -f ".env" ]; then
    ENV_PORT=$(grep -E '^PORT=' .env | tail -n 1 | cut -d '=' -f2 | tr -d '[:space:]"'\''')
    if [ -n "$ENV_PORT" ]; then
        TARGET_PORTS="$ENV_PORT 5001 5000"
    fi
fi

PIDS=""

add_pid() {
    local pid="$1"
    if [ -n "$pid" ] && [ "$pid" != "$$" ] && [ "$pid" != "$PPID" ]; then
        case " $PIDS " in
            *" $pid "*) ;;
            *) PIDS="$PIDS $pid" ;;
        esac
    fi
}

# 1. Match Python/Flask/Gunicorn processes for this project
while IFS= read -r line; do
    pid=$(echo "$line" | awk '{print $1}')
    cmd=$(echo "$line" | sed 's/^[0-9]*[[:space:]]*//')
    case "$cmd" in
        *"$PROJECT_DIR/venv/bin/python"*|*"python"*"run.py"*|*"flask"*"run"*|*"gunicorn"*"app"*)
            add_pid "$pid"
            ;;
    esac
done < <(ps -eo pid=,command= | sed 's/^[[:space:]]*//')

# 2. Check listening TCP sockets on target ports (Python/Flask/Gunicorn only, avoiding macOS ControlCenter)
if command -v lsof >/dev/null 2>&1; then
    for port in $TARGET_PORTS; do
        while IFS= read -r pid; do
            [ -z "$pid" ] && continue
            proc_name=$(ps -p "$pid" -o comm= 2>/dev/null)
            case "$proc_name" in
                *python*|*Python*|*gunicorn*|*flask*)
                    add_pid "$pid"
                    ;;
            esac
        done < <(lsof -nP -iTCP:"$port" -sTCP:LISTEN -t 2>/dev/null)
    done
fi

PIDS=$(echo "$PIDS" | xargs)

if [ -z "$PIDS" ]; then
    echo "ℹ️  No running Project Monitoring System server was found."
    echo "✅ Everything is already stopped and closed."
    echo ""
    exit 0
fi

echo "🔍 Found running server process(es): $PIDS"
echo "⏳ Sending graceful shutdown signal (SIGTERM)..."

for pid in $PIDS; do
    kill -TERM "$pid" 2>/dev/null
done

# Wait up to 5 seconds for graceful shutdown so SQLite/DB connections flush cleanly
for _ in 1 2 3 4 5 6 7 8 9 10; do
    REMAINING=""
    for pid in $PIDS; do
        if kill -0 "$pid" 2>/dev/null; then
            REMAINING="$REMAINING $pid"
        fi
    done
    REMAINING=$(echo "$REMAINING" | xargs)
    if [ -z "$REMAINING" ]; then
        break
    fi
    sleep 0.5
done

# Force-stop any stubborn process still alive
REMAINING=""
for pid in $PIDS; do
    if kill -0 "$pid" 2>/dev/null; then
        REMAINING="$REMAINING $pid"
    fi
done
REMAINING=$(echo "$REMAINING" | xargs)

if [ -n "$REMAINING" ]; then
    echo "⚠️  Process(es) still running ($REMAINING); forcing stop (SIGKILL)..."
    for pid in $REMAINING; do
        kill -KILL "$pid" 2>/dev/null
    done
    sleep 0.3
fi

echo "✅ Project server stopped cleanly and port released."
echo "ℹ️  You can now close your browser tab and Terminal window(s)."
echo ""
