const assert = require('node:assert/strict');

async function centeredHeader(page) {
  await page.evaluate(() => document.fonts.ready);
  const layout = await page.locator('.gt-home').evaluate(home => {
    const rect = home.getBoundingClientRect();
    const boxes = [...document.querySelectorAll('.gt-top .afx-hud-toggle, .gt-brand, .gt-tools, .gt-exit')]
      .filter(el => !el.matches('.gt-exit') || getComputedStyle(el).position === 'absolute')
      .map(el => el.getBoundingClientRect()).sort((a,b) => a.left - b.left);
    return {
      title: home.innerText,
      centered: Math.abs(rect.left + rect.width / 2 - innerWidth / 2) <= 0.5,
      separated: boxes.slice(1).every((box,i) => box.left > boxes[i].right)
    };
  });
  assert.deepEqual(layout,{title:'Iarca Gallery',centered:true,separated:true},'Header at '+page.viewportSize().width+'px');
}

async function primary3D(page,container) {
  const link = page.locator(container+' .gt-actions [data-inspect]');
  assert.equal(await link.innerText(),'3D');
  assert.equal(await link.locator('svg, img').count(),0);
  assert.equal(await link.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(210, 105, 58)');
  if (container === '.gt-stop') {
    const next = page.locator('.gt-stop .gt-actions button:last-child');
    assert.match(await next.innerText(),/next/i);
    assert.equal(await next.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
  }
}

async function inspectionControls(page) {
  const rail = page.getByRole('group',{name:'Painting controls'});
  await rail.waitFor({state:'visible'});
  assert.equal(await rail.getByRole('button',{name:/^painting details$/i}).count(),1);
  for (const [width,height] of [[1440,900],[844,390],[320,568],[390,844]]) {
    await page.setViewportSize({width,height});
    const layout = await rail.evaluate(group => {
      const railBox = group.getBoundingClientRect();
      const buttons = [...group.querySelectorAll(':scope > button')];
      const rects = buttons.map(button=>button.getBoundingClientRect());
      const vertical = getComputedStyle(group).flexDirection === 'column';
      return {
        docked: vertical ? railBox.left > innerWidth/2 : railBox.top > innerHeight/2,
        vertical,
        accessible: rects.every((r,i) =>
          r.width >= 44 && r.height >= 44 &&
          r.left >= railBox.left && r.right <= railBox.right && r.top >= railBox.top && r.bottom <= railBox.bottom &&
          buttons[i].contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))),
        separate: rects.slice(1).every((r,i) => vertical ? r.top >= rects[i].bottom : r.left >= rects[i].right)
      };
    });
    assert.deepEqual(layout,{docked:true,vertical:width>=800,accessible:true,separate:true},'Painting controls at '+width+'px');
  }
}
module.exports = {centeredHeader,primary3D,inspectionControls};
