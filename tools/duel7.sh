#!/bin/sh
# Many fights in eight processes and one table: sh tools/duel7.sh [fights in each process] ; SPEC='{"su27":{"pitch":1.25}}' tries other numbers
n=${1:-10}; i=0; for l in hard normal; do for s in 1 101 201 301; do node tools/trio.mjs $l $s $n & done; done | grep '^{' | node -e '
const L=require("fs").readFileSync(0,"utf8").trim().split("\n").map(JSON.parse); for (const lv of ["hard","normal","all"]) { const A=L.filter(x=>lv==="all"||x.level===lv), S=(k,n)=>A.reduce((a,x)=>a+x[k][n],0), T=A.reduce((a,x)=>a+x.T,0); console.log(lv.padEnd(7)+Object.keys(A[0].K).map(n=>`${n} ${(S("K",n)/S("D",n)).toFixed(2)} (${S("K",n)}/${S("D",n)}, m${S("M",n)}, c${S("C",n)})`).join("  "),"min",T.toFixed(0)); }'
