#!/bin/zsh
set -u
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export PORT=47831
url="http://127.0.0.1:$PORT"
ready() {
  /usr/bin/curl --noproxy '*' -fsS --max-time 1 "$url/state" 2>/dev/null | /usr/bin/grep -q '"running":.*"pending":.*"mobile":false'
}
if ready; then
  /usr/bin/open "$url/"
  exit 0
fi
if ! command -v node >/dev/null; then
  echo 'Node.js 22 以降をインストールしてから起動してください。'
  exit 1
fi
node server.mjs &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
trap 'exit 0' HUP INT TERM
for i in {1..80}; do
  if ! kill -0 "$pid" 2>/dev/null; then exit 1; fi
  if ready; then
    /usr/bin/open "$url/"
    echo 'テスト終了後、サーバーを閉じるにはこのウインドウで Control + C を押してください。'
    wait "$pid"
    exit $?
  fi
  sleep 0.15
done
echo '起動を確認できませんでした。'
exit 1
