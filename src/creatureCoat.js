// Keep fur, hard enamel and luminous inlays in the same indexed mesh.
// The three per-vertex channels are nap, polish and emitted light.
export const paints={
  default:[1,0,0],
  '#19132b':[0,.74,0], '#fffbe3':[0,.87,.55],
  '#ffae04':[0,.83,.44], '#803981':[0,.79,.2], '#367f8d':[0,.81,.16],
  '#ffbd24':[0,.77,1.1], '#ff4458':[0,.19,1.2],
  '#914a22':[0,1,0], '#d68831':[0,1,.08], '#ffcf6f':[0,1,.17], '#fff0ab':[0,1,.35],
  '#ee4917':[0,.54,.23], '#ff8114':[0,.49,.58], '#ffbc16':[0,.54,.86],
  '#ffe778':[0,.65,1.1], '#fff8cd':[0,.54,1.65],
  '#1661b3':[0,.45,.07], '#21bddc':[0,.68,.18], '#80f6ff':[0,.55,.42], '#d4ffff':[0,.42,.65],
  '#dfabe7':[0,.57,.28], '#ffdfa5':[0,.72,.15]
}
export const enamel={...paints,default:[0,.68,0]}

// Shared per avatar, even for joints that enter view after an evolution.
// The shader keeps Three's standard light, shadow, fog and tone mapping.
export function dress(model){
  const beat={value:0}, charge={value:0}, hit={value:0}
  function compile(shader){
    Object.assign(shader.uniforms,{beat,charge,hit})
    shader.vertexShader='uniform float beat, charge; attribute vec3 coat; varying vec3 vCoat, vHair;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vCoat=coat;
        vHair=position;
        if(coat.x<0.){
          float tip=smoothstep(.18,1.42,position.y);
          float whirl=position.y*6.-beat+position.x*2.;
          transformed.x+=tip*sin(whirl)*.094;
          transformed.z+=tip*(.088*cos(whirl)+.058*sin(position.x*12.+beat));
          transformed.y+=tip*(.054*sin(whirl+position.z*7.)+.19*charge);
          vCoat.x=0.;
        }
      `)
    shader.fragmentShader='uniform float beat, charge, hit; varying vec3 vCoat, vHair;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(.84,.31,vCoat.y);
      `)
      .replace('float metalnessFactor = metalness;',`float metalnessFactor = metalness;
        metalnessFactor=max(metalnessFactor,smoothstep(.84,.99,vCoat.y)*.36);`)
      .replace('#include <opaque_fragment>',`
        // Vary the grain in joint space so it follows the body in motion.
        // Fade sub-pixel strands as the camera rises for the tactical view.
        float curl=sin(vHair.z*13.0+vHair.x*5.0);
        float bend=vHair.z*.29+.037*curl;
        vec2 fibers=vec2(vHair.x+.4*bend,vHair.y-bend);
        vec2 u=vec2(147.,171.)*fibers+3.0*sin(fibers.yx*31.0);
        vec2 ribbon=sin(u)*clamp(1.-.22*fwidth(u),0.,1.);
        outgoingLight*=1.+vCoat.x*dot(ribbon,vec2(.079,.11));
        if(vCoat.z>.2&&vCoat.x==0.){
          float facet=sin(vHair.y*34.+vHair.x*11.)*sin(vHair.z*37.-vHair.y*23.);
          outgoingLight*=1.+.33*facet;
        }
        float edge=1.-abs(dot(normal,normalize(vViewPosition)));
        float rim=edge*edge*(.24+.76*smoothstep(-.75,.75,normal.y));
        vec3 shine=sqrt(max(diffuseColor.rgb,vec3(0.)));
        outgoingLight+=rim*(shine*.36+vec3(.12,.095,.08))*(.58+vCoat.y);
        float metalEdge=smoothstep(.78,.99,vCoat.y)*edge*edge;
        outgoingLight+=metalEdge*vec3(.22,.13,.06)*(1.+.6*sin(beat+vHair.x*7.));
        float shimmer=.77+.21*sin(beat+vHair.z*6.+vHair.y*4.);
        outgoingLight+=vCoat.z*(diffuseColor.rgb+.09*shine)*(shimmer+charge*2.3);
        outgoingLight+=charge*rim*shine*.73+hit*vec3(1.55,.59,.28);
        #include <opaque_fragment>
      `)
  }
  model.traverse(obj=>{
    if(obj.geometry?.attributes?.coat)obj.material.onBeforeCompile=compile
  })
  return {beat,charge,hit}
}
