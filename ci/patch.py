# Small look fixes applied to the scene file at build time (keeps edits tiny). Each replacement must match once.
import re, sys
p = 'how-you-invented/engine/stone-circle.js'
s = open(p).read()
fixes = [
  ("c.setHSL(0.09 + rnd() * 0.05, 0.05, 0.11 + rnd() * 0.16)", "c.setHSL(0.08 + rnd() * 0.05, 0.04, 0.05 + rnd() * 0.10)"),
  ("g.fillStyle = '#c3ae92'", "g.fillStyle = '#b39b7b'"),
  ("color: '#aeb9bd'", "color: '#d3dde0'"),
  ("color: '#6f8790'", "color: '#8fa6ae'"),
  ("new THREE.BoxGeometry(70, 1.0, 2.4)", "new THREE.BoxGeometry(70, 1.6, 2.4)"),
  ("color: '#dff3ef', transparent: true, opacity: 0.85", "color: '#ffffff', transparent: true, opacity: 0.92"),
  ("WK[0] = [-0.5, 2.4, 0];", "WK[0] = [0.45, 2.4, 0];"),
  ("const shovel = new THREE.Group();",
   "you.root.traverse((o) => { if (o.isMesh && /casualsuit/.test(o.name)) { o.material = o.material.clone(); o.material.map = null; o.material.color.set('#f26a1b'); o.material.needsUpdate = true; } });\nconst shovel = new THREE.Group();"),
]
for a, b in fixes:
    n = s.count(a)
    if n != 1:
        print('PATCH WARNING: expected 1 match, got', n, 'for', a[:50]); continue
    s = s.replace(a, b)
open(p, 'w').write(s)
print('patched', len(fixes), 'rules')
