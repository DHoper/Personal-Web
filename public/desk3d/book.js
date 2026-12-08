/* Koros Studio 3D — 真正的書：封面、書背、頁塊，一頁一頁翻
   書的座標：x 從書背(0) 到書口(w)；y 是厚度（往上）；z 沿著書背，置中。
   平放在桌上時封面朝 +y。                                                */
G.makeBook = o => {
  const T = G.T, { M, canvas, text, FONT } = G;
  const w = o.w, h = o.h, th = o.th, ct = o.ct || Math.min(.004, th * .14), B = th - ct * 2;
  const pageW = 640, pageH = Math.round(640 * h / w);
  const root = new T.Group(), vis = new T.Group(); root.add(vis);
  const nodes = {}; root.userData.nodes = nodes; root.userData.visual = vis;

  /* ---- 頁面畫布 ---- */
  const paperBg = (g, i) => {
    g.fillStyle = o.paper || '#f4ecdb'; g.fillRect(0, 0, pageW, pageH);
    const gr = g.createLinearGradient(i % 2 ? 0 : pageW, 0, i % 2 ? 60 : pageW - 60, 0); gr.addColorStop(0, 'rgba(90,60,30,.16)'); gr.addColorStop(1, 'rgba(90,60,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, pageW, pageH);
    for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(120,90,50,${Math.random() * .04})`; g.fillRect(Math.random() * pageW, Math.random() * pageH, 3, 3); }
  };
  const pages = (o.pages || []).slice(); if (pages.length % 2) pages.push({ html: '' });
  const pageTex = pages.map((p, i) => {
    const c = canvas(pageW, pageH, g => { paperBg(g, i); if (p.draw) p.draw(g, pageW, pageH); g.fillStyle = '#9a8c7a'; g.font = `20px ${FONT.serif}`; g.textAlign = 'center'; if (p.draw) g.fillText(String(i + 1), pageW / 2, pageH - 28); });
    return G.texFrom(c);
  });
  const blankTex = G.texFrom(canvas(64, 64, g => { g.fillStyle = o.paper || '#f4ecdb'; g.fillRect(0, 0, 64, 64); }));
  const n = pages.length, spreads = n / 2;

  /* ---- 材質 ---- */
  const covM = o.coverMat || M(o.color || '#3c5a7a', { roughness: .75 });
  const edgeM = M(0xe8dcc2, { roughness: 1 });
  const frontM = o.coverCanvas ? M(0xffffff, { map: G.texFrom(o.coverCanvas), roughness: .75 }) : covM;
  const spineM = o.spineCanvas ? M(0xffffff, { map: G.texFrom(o.spineCanvas), roughness: .75 }) : covM;
  const pageMat = tex => new T.MeshStandardMaterial({ map: tex, roughness: .95 });

  /* ---- 後半（封底 + 右頁塊） ---- */
  const back = new T.Group(); vis.add(back); nodes.Back = back;
  const backCover = G.box(w, ct, h, covM, back, w / 2, ct / 2, 0);
  const rBlock = G.box(w - .005, 1, h - .008, edgeM, back, w / 2 - .002, 0, 0);
  const rTop = new T.Mesh(new T.PlaneGeometry(w - .005, h - .008), pageMat(pageTex[1] || blankTex)); rTop.rotation.x = -Math.PI / 2; rTop.receiveShadow = true; back.add(rTop);
  rTop.rotation.z = 0;
  // 書背
  const spine = new T.Mesh(new T.BoxGeometry(ct * 1.2, th, h), [spineM, spineM, covM, covM, covM, covM]); spine.position.set(-ct * .6, th / 2, 0); spine.castShadow = spine.receiveShadow = true; vis.add(spine); nodes.Spine = spine;
  // 書背的面要朝 -x：BoxGeometry 第 2 個材質是 -x
  spine.material = [covM, spineM, covM, covM, covM, covM];

  /* ---- 前半（封面 + 左頁塊），以書背中間為軸 ---- */
  const front = new T.Group(); front.position.set(0, th / 2, 0); vis.add(front); nodes.Front = front;
  const frontCover = new T.Mesh(new T.BoxGeometry(w, ct, h), [covM, covM, frontM, covM, covM, covM]); frontCover.position.set(w / 2, th / 2 - ct / 2, 0); frontCover.castShadow = frontCover.receiveShadow = true; front.add(frontCover);
  const lBlock = G.box(w - .005, 1, h - .008, edgeM, front, w / 2 - .002, 0, 0);
  const lTop = new T.Mesh(new T.PlaneGeometry(w - .005, h - .008), pageMat(pageTex[0] || blankTex)); lTop.rotation.x = Math.PI / 2; lTop.rotation.z = Math.PI; lTop.receiveShadow = true; front.add(lTop);
  // 內封（封面內側），翻到第一頁前看得到
  if (o.spiral) {
    for (let i = 0; i < 10; i++) { const r = new T.Mesh(new T.TorusGeometry(Math.max(.006, th * .55), .0012, 6, 14), M(0x2a2a2a, { metalness: .6, roughness: .4 })); r.position.set(-.002, th / 2, -h / 2 + .015 + i * (h - .03) / 9); r.rotation.y = 0; vis.add(r); }
  }

  /* ---- 翻動中的那一頁 ---- */
  const SEG = 18;
  const tg = new T.BufferGeometry();
  const pos = new Float32Array((SEG + 1) * 2 * 3), uv = new Float32Array((SEG + 1) * 2 * 2), idx = [];
  for (let i = 0; i <= SEG; i++) { uv.set([i / SEG, 1, i / SEG, 0], i * 4); if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  tg.setAttribute('position', new T.BufferAttribute(pos, 3)); tg.setAttribute('uv', new T.BufferAttribute(uv, 2)); tg.setIndex(idx);
  const turnFrontM = new T.MeshStandardMaterial({ map: blankTex, roughness: .95, side: T.FrontSide });
  const turnBackM = new T.MeshStandardMaterial({ map: blankTex, roughness: .95, side: T.BackSide });
  turnFrontM.depthTest = turnBackM.depthTest = false;
  const turnA = new T.Mesh(tg, turnFrontM), turnB = new T.Mesh(tg, turnBackM); turnA.castShadow = true; turnA.renderOrder = turnB.renderOrder = 10;
  const turnG = new T.Group(); turnG.add(turnA, turnB); turnG.visible = false; vis.add(turnG);

  /* ---- 狀態 ---- */
  let spread = 0, target = 0, openK = 0, openT = 0, turn = null;
  const flipTex = t => { if (!t) return blankTex; const c = t.clone(); c.needsUpdate = true; c.wrapS = T.RepeatWrapping; c.repeat.x = -1; c.offset.x = 1; return c; };
  function setStacks(p) { // p = 左邊已翻過的頁數比例
    const bL = Math.max(.0008, B * p), bR = Math.max(.0008, B - bL + .0008 - .0008);
    rBlock.scale.y = bR; rBlock.position.y = ct + bR / 2; rTop.position.set(w / 2 - .002, ct + bR + .0004, 0);
    lBlock.scale.y = bL; lBlock.position.y = th / 2 - ct - bL / 2; lTop.position.set(w / 2 - .002, th / 2 - ct - bL - .0004, 0);
    return { bL, bR };
  }
  function showSpread() {
    lTop.material.map = pageTex[spread * 2] || blankTex; lTop.material.needsUpdate = true;
    rTop.material.map = pageTex[spread * 2 + 1] || blankTex; rTop.material.needsUpdate = true;
  }
  showSpread(); setStacks(spreads ? (spread + .5) / spreads * .0 + .5 * 0 : 0);
  function layoutTurn(a, t, dir, r0) {
    const bend = Math.sin(t * Math.PI) * .55 * dir;
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG, x = u * (w - .006);
      const phi = a + bend * u * u;
      const X = x * Math.cos(phi) - r0 * Math.sin(phi), Y = x * Math.sin(phi) + r0 * Math.cos(phi);
      pos.set([X, Y + th / 2, -h / 2 + .004, X, Y + th / 2, h / 2 - .004], i * 6);
    }
    tg.attributes.position.needsUpdate = true; tg.computeVertexNormals(); tg.computeBoundingSphere();
  }

  root.userData.open = v => { openT = v ? 1 : 0; if (v) AU.play('page', null); if (!v) { spread = 0; target = 0; turn = null; turnG.visible = false; showSpread(); } };
  // 翻頁：可以點（自動翻完），也可以拖（頁面跟著手走，放開時過半就翻過去，不然彈回來）
  function begin(d) {
    if (turn) { if (turn.manual && turn.d === d) { turn.peek = false; return true; } return false; }
    if (openK < .8) return false;
    const ns = spread + d; if (ns < 0 || ns >= spreads) return false;
    if (d > 0) { turnFrontM.map = pageTex[spread * 2 + 1]; turnBackM.map = flipTex(pageTex[spread * 2 + 2]); rTop.material.map = pageTex[spread * 2 + 3] || blankTex; }
    else { turnFrontM.map = pageTex[spread * 2 - 1]; turnBackM.map = flipTex(pageTex[spread * 2]); lTop.material.map = pageTex[spread * 2 - 2] || blankTex; }
    turnFrontM.needsUpdate = turnBackM.needsUpdate = rTop.material.needsUpdate = lTop.material.needsUpdate = true;
    turn = { d, t: 0, tm: 0, from: spread, manual: true, goal: 0 }; turnG.visible = true;
    return true;
  }
  root.userData.turn = d => { if (!begin(d)) return false; turn.manual = false; turn.peek = false; turn.goal = 1; target = turn.from + d; AU.play('page', null); return true; };
  root.userData.canTurn = d => !turn || (turn.manual && turn.d === d) ? (spread + d >= 0 && spread + d < spreads && openK > .8) : false;
  root.userData.dragStart = d => { const ok = begin(d); if (ok) AU.play('paper', null); return ok; };
  root.userData.drag = v => { if (turn && turn.manual) turn.tm = Math.max(0, Math.min(1, v)); };
  root.userData.dragEnd = () => { if (!turn || !turn.manual) return; turn.manual = false; turn.goal = turn.tm > .32 ? 1 : 0; if (turn.goal) { target = turn.from + turn.d; AU.play('page', null); } };
  root.userData.peek = side => { // 滑鼠移到書頁上，書角稍微翹起來
    if (side) { if (turn && turn.peek && turn.d !== side) { turn.manual = false; turn.goal = 0; turn.peek = false; return; } if (!turn && begin(side)) { turn.peek = true; turn.tm = .07; } }
    else if (turn && turn.peek) { turn.manual = false; turn.goal = 0; turn.peek = false; }
  };
  root.userData.page = () => target; root.userData.count = spreads;
  root.userData.pageHtml = () => [pages[target * 2], pages[target * 2 + 1]].map(p => p && p.html || '').join('');
  root.userData.update = dt => {
    openK += (openT - openK) * Math.min(1, dt * 5);
    const reading = Math.PI - .14;
    front.rotation.z = openK * reading;
    const p = spreads ? spread / spreads : 0;
    let pl = openK > .02 ? Math.min(1, (spread + (turn ? turn.d * Math.min(1, turn.t) : 0) + .5) / spreads) : 0;
    if (openK < .5) pl = 0;
    const { bR } = setStacks(Math.max(0, Math.min(1, pl)));
    if (turn) {
      if (turn.manual) turn.t += (turn.tm - turn.t) * Math.min(1, dt * 16);
      else turn.t = turn.goal ? Math.min(1, turn.t + dt * (1.2 + (1 - turn.t) * 1.6)) : Math.max(0, turn.t - dt * 2.6);
      const t = turn.t, e = t;
      const a = turn.d > 0 ? e * reading : reading - e * reading;
      const r0 = ct + bR + .0012 - th / 2;
      layoutTurn(a, t, turn.d > 0 ? 1 : -1, r0);
      if (!turn.manual && turn.goal && t >= 1) { spread = turn.from + turn.d; target = spread; turn = null; turnG.visible = false; showSpread(); }
      else if (!turn.manual && !turn.goal && t <= 0) { turn = null; turnG.visible = false; showSpread(); }
    }
    vis.visible = !root.userData.swapped;
  };
  root.userData.size = { w, h, th }; root.userData.isOpen = () => openK > .8;
  return root;
};

/* 頁面內容小工具：把一段段文字排進頁面 */
G.pageText = (blocks) => (g, w, h) => {
  const { text, FONT } = G; let y = 70; const x = 56, mw = w - 112;
  blocks.forEach(b => {
    if (b.img && G.IMG[b.img]) { const im = G.IMG[b.img], iw = mw, ih = Math.min(iw * im.height / im.width, h * .42); g.drawImage(im, x, y, iw, ih); g.strokeStyle = 'rgba(60,40,20,.25)'; g.lineWidth = 2; g.strokeRect(x, y, iw, ih); y += ih + 24; return; }
    if (b.gap) { y += b.gap; return; }
    g.fillStyle = b.color || '#2a2622'; g.font = `${b.weight || 400} ${b.size || 26}px ${b.font || FONT.serif}`;
    if (b.center) { g.textAlign = 'center'; g.fillText(b.t, w / 2, y + (b.size || 26)); g.textAlign = 'left'; y += (b.size || 26) * 1.5; return; }
    y = text(g, b.t, x, y + (b.size || 26), mw, (b.size || 26) * (b.lh || 1.5), { max: b.max || 30 }) + (b.after || 10) - (b.size || 26) * .2;
  });
};
