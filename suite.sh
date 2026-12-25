#!/bin/bash
# suite.sh DIR [filter]: runs every tests/*.steps file against its page in DIR (24 Dec 2026); tests/report.steps runs on all 7 pages (25 Dec 2026). Ends SUITE-DONE; any FAIL line needs a look.
D=$(cd "$1" && pwd); cd "$(dirname "$(readlink -f "$0")")"
run(){ s=${1%@*}; b=$(basename $s .steps); p=${b%%-*}; [ "$1" != "$s" ] && { p=${1#*@}; b=$b@$p; }; d=$(grep -oE "tests/[a-z-]+\.json|data ${p}[a-z-]*" $s | head -1 | sed 's/data /tests\//;s/\.json//'); [ -f tests/$b.json ] && d=tests/$b; [ -z "$d" ] && d=tests/$p
 case $p in inbox) f=$2/inbox.html; [ $b = inbox-outbox ] && d=tests/outbox;; sweeps) f=$2/sweeps/index.html;; gapi) f=$2/inbox.html; d=tests/inbox;; outbox) f=$2/outreach.html;; *) f=$2/$p.html;; esac
 r=$(timeout 150 python3 smoke.py $f --data $d.json --steps $s 2>&1); echo "$r"|tail -1|grep -q PASS && echo "PASS $b" || { echo "FAIL $b ($d)"; echo "$r"|tail -5|cut -c1-300; }; }
export -f run; { ls tests/*.steps | grep -v /report.steps; printf "tests/report.steps@%s\n" home inbox outreach firms intros sequences sweeps; } | grep -E "${2:-.}" | xargs -P3 -I{} bash -c "run {} $D"; echo SUITE-DONE
