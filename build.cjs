const esbuild=require('esbuild')
esbuild.buildSync({entryPoints:['gallery.source.js'],bundle:true,format:'esm',minify:true,loader:{'.glsl':'text'},outfile:'gallery.js',nodePaths:require.resolve.paths('three')})
