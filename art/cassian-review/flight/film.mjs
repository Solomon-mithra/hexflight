// Display-referred grading shared by the hand-lit gorge and sRGB riders.
// Preserve a little blue in the toe, split warm highlights from cool
// shadows, then taper each channel into white without a hard clip.
export const filmGrade=`
vec3 filmGrade(vec3 color, float night){
 vec3 c=max(color,vec3(0.));
 float y=dot(c,vec3(.2126,.7152,.0722));
 float light=smoothstep(.055,.68,y);
 float shade=(1.-light)*(1.-.46*night);
 vec3 split=mix(vec3(1.),vec3(.84,1.024,1.13),shade);
 split+=vec3(.051,.005,-.055)*light*(1.-night);
 c=mix(vec3(y),c,.94)*split;
 c*=mix(.745+.104*night,1.178,light);
 c+=vec3(.012,.021,.031)*(1.-light);
 vec3 knee=max(c-.72,vec3(0.));
 return c-knee*knee/(.275+knee);
}
`
