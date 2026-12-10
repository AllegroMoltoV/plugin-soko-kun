#!/usr/bin/env bash
# scan-network.sh のテスト。CI の test のジョブで実行する。vitest は Workers のプールで動き子プロセスを起動できないため、bash で書く。
# 使い方: test-scan-network.sh
set -euo pipefail

# 別のディレクトリへ移ってから呼ぶテストがあるため、絶対パスにする。CDPATH が export されていると cd が移った先を
# 標準出力に書き、パスが壊れるため、テストの全体で外す。CDPATH のテストは、呼び出しごとに環境変数で渡す。
unset CDPATH
script="$(cd -- "$(dirname -- "$0")" && pwd)/scan-network.sh"
work="$(mktemp -d)"
trap 'rm -rf "${work}"' EXIT
mkdir -p "${work}/src" "${work}/bin"

# 一致する行に UTF-8 として読めないバイト (cp1252 の引用符) を含むファイル。UTF-8 のロケールの grep はこの行を出力しないため、
# 通信の処理をこの種の行に置くと検出を逃れられる。
printf 'curl_easy_init(); // \x93x\x94\n' > "${work}/src/legacy.cpp"
# NUL を含むファイルは、-I でバイナリとして読まない。現在の動作を確かめるもので、望ましい挙動として固定する意図ではない。
printf '\x00\x01curl_easy_init\x00' > "${work}/bin/blob.dat"
# ファイル名に : を含むファイル。grep の出力を最初の : で分けると、行番号の欄を作者が決められる。
# a:null:b.cpp は行番号が null になって受け口に捨てられ、a:x:b.cpp は jq の --argjson が失敗して検出が止まる。
printf 'curl_easy_init();\n' > "${work}/src/a:null:b.cpp"
printf 'curl_easy_init();\n' > "${work}/src/a:x:b.cpp"

result="$(bash "${script}" "${work}")"
actual="$(jq -c '[.hits[] | {file, line, api}]' <<< "${result}")"
expected='[{"file":"src/a:null:b.cpp","line":1,"api":"libcurl"},{"file":"src/a:x:b.cpp","line":1,"api":"libcurl"},{"file":"src/legacy.cpp","line":1,"api":"libcurl"}]'
if [ "${actual}" != "${expected}" ]; then
  echo "scan-network.sh: expected ${expected}, got ${actual}" >&2
  echo "locale: LANG=${LANG:-unset} LC_ALL=${LC_ALL:-unset}" >&2
  exit 1
fi

# grep が失敗 (終了コード 2 以上) したときに、当たり 0 件の成功として通さず、スクリプトが失敗すること。0 件として通すと、作者は
# grep を失敗させるだけで通信の検出を逃れられる。PATH の先頭に置いた代役の grep で、指定した引数を含む呼び出しだけを失敗させる。
# 読めないファイルを置く方法は、root で動く環境やファイルの権限を持たないファイルシステムで失敗を起こせないため使わない。
real_grep="$(command -v grep)"
mkdir -p "${work}/shim"
cat > "${work}/shim/grep" <<EOF
#!/usr/bin/env bash
for arg in "\$@"; do
  if [ "\${arg}" = "\${FAIL_ON}" ]; then
    echo "grep: simulated failure" >&2
    exit 2
  fi
done
exec "${real_grep}" "\$@"
EOF
chmod +x "${work}/shim/grep"
# $1 の引数を含む grep の呼び出しを失敗させ、スクリプトが非 0 で終わり、標準出力に何も書かず、標準エラーに $2 を含むことを
# 確かめる。verify.yaml は終了コードを捨て、標準出力を JSON として読めた版を done にするため、失敗の判定は標準出力が空であることに頼る。
expect_grep_failure() {
  local errors status=0
  FAIL_ON="$1" PATH="${work}/shim:${PATH}" bash "${script}" "${work}/src" > "${work}/stdout" 2> "${work}/stderr" || status=$?
  errors="$(cat "${work}/stderr")"
  if [ "${status}" -eq 0 ] || [ -s "${work}/stdout" ] || [[ "${errors}" != *"$2"* ]]; then
    echo "scan-network.sh (grep failure on $1): expected a non-zero exit, empty stdout, and \"$2\" on stderr," \
      "got exit ${status}, $(wc -c < "${work}/stdout") bytes on stdout: ${errors}" >&2
    exit 1
  fi
}
# 候補のファイルを探す grep (-rlIEZ) と、xargs で包んだパターンごとの照合の grep (-nHIEZ)。
expect_grep_failure -rlIEZ 'grep failed while listing candidates (exit 2)'
expect_grep_failure -nHIEZ 'grep failed while matching'

# 引数が空のとき、現在のディレクトリを探さず、スクリプト自身の検査で失敗すること。bash 5.2 以前の cd "" は何もせずに成功し、
# bash 5.3 の cd は空の引数を失敗にする。CI の bash 5.3 でも検査を外したことを検出できるよう、検査の文が出ることも確かめる。
status=0
(cd "${work}/src" && bash "${script}" "") > "${work}/stdout" 2> "${work}/stderr" || status=$?
errors="$(cat "${work}/stderr")"
if [ "${status}" -eq 0 ] || [ -s "${work}/stdout" ] || [[ "${errors}" != *"the source directory is empty"* ]]; then
  echo "scan-network.sh (empty argument): expected a non-zero exit, empty stdout, and \"the source directory is empty\" on stderr," \
    "got exit ${status}, $(wc -c < "${work}/stdout") bytes on stdout: ${errors}" >&2
  exit 1
fi

# src を探した結果。TMPDIR と CDPATH のテストで、探したディレクトリが正しいことを確かめる。
expected_src='[{"file":"a:null:b.cpp","line":1,"api":"libcurl"},{"file":"a:x:b.cpp","line":1,"api":"libcurl"},{"file":"legacy.cpp","line":1,"api":"libcurl"}]'
# TMPDIR が相対パスのとき。作業ディレクトリが相対パスのままだと、探すディレクトリへ移った後に候補を書き出せず、当たり 0 件の成功になる。
mkdir -p "${work}/relative-tmp"
result="$(cd "${work}" && TMPDIR=relative-tmp bash "${script}" "${work}/src")"
actual="$(jq -c '[.hits[] | {file, line, api}]' <<< "${result}" 2>&1)" || true
if [ "${actual}" != "${expected_src}" ]; then
  echo "scan-network.sh (relative TMPDIR): expected ${expected_src}, got ${actual}" >&2
  exit 1
fi
# CDPATH が export されていて、引数が相対パスのとき。cd が CDPATH の先の同じ名前のディレクトリへ移ると、別のソースを探し、
# 移った先を標準出力に書いて JSON を壊す。
mkdir -p "${work}/decoy/src"
printf 'WinHttpOpen();\n' > "${work}/decoy/src/decoy.cpp"
result="$(cd "${work}" && CDPATH="${work}/decoy" bash "${script}" src)"
actual="$(jq -c '[.hits[] | {file, line, api}]' <<< "${result}" 2>&1)" || true
if [ "${actual}" != "${expected_src}" ]; then
  echo "scan-network.sh (CDPATH): expected ${expected_src}, got ${actual}" >&2
  exit 1
fi

# 候補のパスの合計が引数の上限 (ARG_MAX) を超える場面。候補を grep のコマンドラインに並べると、grep を起動できず、
# 当たり 0 件として通信の検出を逃れられる。約 3,800 バイトのパスのファイルを、合計が ARG_MAX を超える数だけ置く。
# ARG_MAX はスタックの上限で変わるため、実行する環境の値から数を決める。
arg_max="$(getconf ARG_MAX)"
files=$(( arg_max / 3700 + 100 ))
echo "ARG_MAX=${arg_max}, files=${files}"
many="${work}/many"
deep="${many}/deep"
for _ in $(seq 1 15); do deep="${deep}/$(printf 'd%.0s' $(seq 1 250))"; done
mkdir -p "${deep}" "${many}/src"
for n in $(seq 1 "${files}"); do printf '// socket (\n' > "${deep}/f${n}.cpp"; done
printf 'curl_easy_init();\n' > "${many}/src/real.cpp"
result="$(bash "${script}" "${many}")"
actual="$(jq -c '[.hits[] | select(.file == "src/real.cpp") | {file, line, api}]' <<< "${result}")"
expected='[{"file":"src/real.cpp","line":1,"api":"libcurl"}]'
if [ "${actual}" != "${expected}" ] || [ "$(jq '.hits | length' <<< "${result}")" -ne 50 ] || [ "$(jq '.truncated' <<< "${result}")" != "true" ]; then
  echo "scan-network.sh (ARG_MAX): expected ${expected} with 50 hits and truncated, got $(jq -c '{n: (.hits | length), truncated, real: [.hits[] | select(.file == "src/real.cpp")]}' <<< "${result}")" >&2
  exit 1
fi

# 探すディレクトリからの相対では書き出せるが、絶対パスでは上限 (PATH_MAX、4096 バイト) を超えるファイル。絶対パスで grep に
# 渡すと開けず、その版の通信の検出が消える。絶対パスでは作れないため、1 段ずつ移りながら作る。
# 相対は 16 x 251 + 8 = 4,024 バイトで上限より短く、探すディレクトリの名前 (100 バイト) を前に付けた絶対パスは上限を超える。
long="${work}/$(printf 'q%.0s' $(seq 1 100))"
mkdir -p "${long}"
(
  cd "${long}"
  for _ in $(seq 1 16); do
    name="$(printf 'p%.0s' $(seq 1 250))"
    mkdir "${name}"
    cd "${name}"
  done
  printf 'curl_easy_init();\n' > deep.cpp
)
result="$(bash "${script}" "${long}")"
actual="$(jq -c '[.hits[] | {line, api, deep: (.file | endswith("/deep.cpp"))}]' <<< "${result}")"
expected='[{"line":1,"api":"libcurl","deep":true}]'
if [ "${actual}" != "${expected}" ]; then
  echo "scan-network.sh (PATH_MAX): expected ${expected}, got ${actual}" >&2
  exit 1
fi

echo "scan-network.sh: ok (LANG=${LANG:-unset} LC_ALL=${LC_ALL:-unset})"
