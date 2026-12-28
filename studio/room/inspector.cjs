// Fit the native Iarca renderer between the painting room tools. The normal
// catalogue keeps its original camera, opaque background and inspection bar.
module.exports = function inspector(name, source, edit) {
  if (name === 'collection.js') {
    source = edit(source, 'antialias:true,alpha:false', 'antialias:true,alpha:true');
    return edit(source, 'const surface=createSurface(', "renderer.setClearAlpha(dialog.classList.contains('in-room') ? 0 : 1);\n  const surface=createSurface(");
  }
  source = edit(source, 'const bottom=Math.max(h<480?64:82,safeBottom);', 'let bottom=Math.max(h<480?64:82,safeBottom);');
  source = edit(source, 'const top=clearOfBack ?', 'let top=clearOfBack ?');
  source = edit(source, 'const vertical=Math.max', [
    'const inRoom=host.classList.contains("in-room");',
    'let side=Math.min(38,Math.max(10,w*.027));',
    'if(inRoom){',
    '  const dock=w<800 && h>520;',
    '  if(dock){',
    '    top=Math.max(112,Math.min(165,h*.187),safeTop);',
    '    bottom=Math.max(140,safeBottom);',
    '    side=16;',
    '  }else if(h<=520){',
    '    top=Math.max(57,safeTop); bottom=63; side=112;',
    '  }else{',
    '    top=Math.min(178,h*.197); bottom=top+24; side=160;',
    '  }',
    '}',
    'const vertical=Math.max'
  ].join('\n    '));
  return edit(source,'const horizontal=1-2*Math.min(38,Math.max(10,w*.027))/w;', 'const horizontal=Math.max(.24,1-2*side/w);');
};
