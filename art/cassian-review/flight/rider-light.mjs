import {filmGrade} from './film.mjs'

// Rider and dragon materials already use ACES. Match the gorge's shoulder
// and shadow tint after conversion to display space, only in the main view.
// Keep every existing rig and fabric shader hook on its own material.
export function matchRiderLight(scene){
 const moonlight={value:0},seen=new Set()
 scene.traverse(({material})=>{
  if(!material?.isMeshStandardMaterial||seen.has(material))return
  seen.add(material)
  const original=material.onBeforeCompile,key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'/film'
  material.onBeforeCompile=function(shader,renderer){
   original.call(this,shader,renderer)
   shader.uniforms.gradeNight=moonlight
   shader.fragmentShader=filmGrade+'\nuniform float gradeNight;\n'+shader.fragmentShader.replace(
    '#include <colorspace_fragment>',`
     #include <colorspace_fragment>
     #ifdef TONE_MAPPING
       gl_FragColor.rgb=mix(gl_FragColor.rgb,filmGrade(gl_FragColor.rgb,gradeNight),.47);
     #endif`)
  }
 })
 return moonlight
}
