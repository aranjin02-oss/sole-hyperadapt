"use client";
import { Canvas, useFrame, useLoader } from "@react-three/fiber";
import { useMemo, useRef, useEffect } from "react";
import * as THREE from "three";

const { clamp, smoothstep } = THREE.MathUtils;
import { footCm } from "./sizing";
import { profile, sideCanvas } from "./sideCanvas";

function paint(shape,palette,id) {
  const canvas=sideCanvas(shape,palette,id,true);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Sweep rounded cross sections around the long axis, recessing the collar.
function last({ section, w, h }, id) {
  const points = [],
    uv = [],
    indices = [],
    colors = [];
  const segments = 240,
    sides = 80;
  const power = (x, p) => Math.sign(x) * Math.abs(x) ** p;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const { x, upper, lower, width } = section(t);
    for (let j = 0; j < sides; j++) {
      const angle = (j * Math.PI * 2) / sides;
      const v = power(Math.sin(angle), 0.68);
      const z =
        power(Math.cos(angle), v > 0 ? 0.76 : 0.43) *
        (1 - 0.18 * Math.max(0, v));
      const y = lower + ((upper - lower) * (v + 1)) / 2;
      const neck = id === 5 ? 0.65 : 0.796;
      const d = ((t - neck) / 0.115) ** 2 + (z / 0.57) ** 2;
      const opening = v > 0.5 ? 1 - smoothstep(d, 0.61, 1) : 0;
      const shade = 1 - 0.92 * opening;
      points.push(x, y - opening * 0.24, z * width);
      colors.push(shade, shade, shade);
      uv.push((x + 1) / 2, 0.5 + (y * w) / (2 * h));
      if (i < segments) {
        const a = i * sides + j,
          b = i * sides + ((j + 1) % sides);
        indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
  }
  const mesh = new THREE.BufferGeometry();
  for (const [key, array, count] of [
    ["position", points, 3],
    ["uv", uv, 2],
    ["color", colors, 3],
  ])
    mesh.setAttribute(key, new THREE.Float32BufferAttribute(array, count));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

function Upper({geometry,texture,shape,palette,id,fit}) {
  return <>
      <mesh geometry={geometry}>
        <meshStandardMaterial
          transparent={!!fit?.inside}
          opacity={fit?.inside ? .26 : 1}
          depthWrite={!fit?.inside}
          map={texture}
          vertexColors
          roughness={0.81}
          side={THREE.DoubleSide}
        />
      </mesh>
      {!fit?.inside && id !== 5 &&
        Array.from({ length: 6 }, (_, i) => {
          const { x, upper, width } = shape.section(0.29 + i * 0.049);
          return (
            <mesh
              key={i}
              position={[x, upper - 0.009, 0]}
              rotation={[Math.PI / 2, 0, 0.09 * (i % 2 ? 1 : -1)]}
            >
              <capsuleGeometry args={[0.011, width * 0.72, 4, 10]} />
              <meshStandardMaterial
                color={
                  palette?.[1] || (id === 2 || id === 4 ? "#27242c" : "#e3e3eb")
                }
              />
            </mesh>
          );
        })}
  </>;
}

function Model({ src, control, palette, id, fit, speed=.4, worn=false }) {
  const ref = useRef();
  const image = useLoader(THREE.TextureLoader, src).image;
  const shape = useMemo(() => profile(image), [image]);
  const geometry = useMemo(() => last(shape, id), [shape, id]);
  const texture = useMemo(
    () => paint(shape, palette, id),
    [shape, palette, id],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  useFrame(({ clock, viewport }, dt) => {
    if(worn)return;
    const obj = ref.current,
      c = control.current;
    if (!c.active && performance.now() > c.resume)
      c.yaw += Math.min(dt, 0.05) * speed;
    obj.rotation.y = c.yaw;
    obj.rotation.x = THREE.MathUtils.damp(obj.rotation.x, c.pitch, 10, dt);
    const scale = Math.min(viewport.width * 0.44, viewport.height * 0.59);
    obj.scale.setScalar(scale);
    obj.position.y = speed ? scale * 0.034 * Math.sin(clock.elapsedTime * 1.6) : 0;
  });
  if(worn) return <Pair fit={fit} {...{geometry,texture,shape,palette,id}}/>;
  return (
    <group ref={ref}>
      <Upper {...{geometry,texture,shape,palette,id}} />
    </group>
  );
}

export default function Shoe({ src, alt, palette, id = 5, speed }) {
  const control = useRef({ yaw: 0, pitch: 0.16, active: false, resume: 0 });
  function move(e) {
    const c = control.current;
    if (!c.active) return;
    const box = e.currentTarget.getBoundingClientRect();
    c.yaw += ((e.clientX - c.x) * 2 * Math.PI) / box.width;
    c.pitch = clamp(c.pitch + ((e.clientY - c.y) * 3) / box.height, -0.8, 0.96);
    c.x = e.clientX;
    c.y = e.clientY;
  }
  return (
    <div
      role="img"
      aria-label={alt}
      className="relative h-full w-full touch-pan-y cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        Object.assign(control.current, {
          active: true,
          x: e.clientX,
          y: e.clientY,
        });
      }}
      onPointerMove={move}
      onLostPointerCapture={() => {
        control.current.active = false;
        control.current.resume = performance.now() + 1800;
      }}
    >
      <Canvas
        camera={{ position: [0, 0, 6], fov: 32 }}
        dpr={[1, 2]}
        gl={{ antialias: true }}
        fallback={<img src={src} alt={alt} />}
      >
        <ambientLight intensity={2.35} />
        <directionalLight position={[-3, 4, 6]} intensity={1.15} />
        <Model key={src} speed={speed} src={src} control={control} palette={palette} id={id} />
      </Canvas>
    </div>
  );
}

import { OrbitControls } from "@react-three/drei";

// Radii along the ankle, sock cuff and tapered denim leg.
const sock = [[.161,-.19],[.166,-.04],[.168,.09],[.16,.20],[.16,.29],[.178,.47],[.193,.61],[.202,.63],[.201,.70],[.194,.712],[.174,.71]];
// Wide straight denim with a double-stitched hem just above the shoe collar.
const jeans = [
  [.31,.075],[.391,.075],[.391,.117],[.386,.13],
  [.383,.205],[.403,.27],[.388,.32],[.374,.37],
  [.39,.46],[.394,.53],[.381,.66],[.38,1.05],
  [.386,1.54],[.383,1.92],[.387,2.3],[.398,2.68],[.405,3.1]
].map(([radius,height])=>[radius*1.25,height]);
const pants = {
  jeans,
  wide:[[.22,.16],[.344,.16],[.352,.22],[.351,.30],[.368,.38],[.346,.48],[.361,.60],[.356,1.3],[.365,2.1],[.392,3.1]],
  joggers:[[.164,.38],[.204,.38],[.214,.54],[.275,.59],[.291,.67],[.27,.76],[.292,.95],[.33,1.38],[.304,1.81],[.338,2.22],[.362,2.61],[.386,3.1]],
  shorts:[[.258,1.92],[.372,1.92],[.374,2],[.364,2.23],[.383,2.65],[.389,3.1]]
};
const shin=[[.168,.63],[.19,.87],[.223,1.04],[.252,1.25],[.258,1.38],[.236,1.62],[.226,1.78],[.254,1.98],[.266,2.15]];
function Fabric({rings,denim=false,color="#f5eee3"}){
  const cloth=useMemo(()=>{
    const points=(denim?[...rings,[rings===jeans?rings.at(-1)[0]:.38,5]]:rings).map(([r,y])=>new THREE.Vector2(r,y));
    const g=new THREE.LatheGeometry(points,192);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i),a=Math.atan2(z,x);
      const folds=denim ? .016*Math.cos(a*9+y*4)+.014*Math.sin(5*a-y*7) : .012*Math.cos(a*48);
      const isJean=rings===jeans;
      const drape=isJean?smoothstep(y,.13,.28)*(1-smoothstep(y,.5,.84)):0;
      const ripple=folds*(isJean?smoothstep(y,.13,.32):1);
      const radius=1+ripple+drape*.028*Math.cos(4*a+9*y);
      p.setXYZ(i,x*radius*(denim?1.03:1.1),y+drape*.046*Math.sin(2*a+6*y),z*radius);
    }
    g.computeVertexNormals();
    return g;
  },[rings,denim]);
  return <mesh geometry={cloth}>
    <meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={.93}/>
  </mesh>;
}

function Leg({cut,fabric,side}){
  const rings=pants[cut];
  const seamColor=cut==="jeans"?"#c39867":new THREE.Color(fabric).multiplyScalar(.62);

  return <>
    <Fabric rings={sock}/>
    {[.52,.56,.675].map(y=><mesh key={y} position={[0,y,0]} scale={[1.1,1,1]}>
      <cylinderGeometry args={[y>.65?.207:.19+(y-.52)*.11,y>.65?.207:.19+(y-.52)*.11,.016,64]}/>
      <meshStandardMaterial color={y>.65?'#e5dece':'#482332'}/>
    </mesh>)}
    <Fabric rings={shin} color="#bf825d"/>
    <Fabric rings={rings} denim color={fabric}/>
    {[1,2].map(index=>{
      const [radius,height]=rings[index];
      return <mesh key={index} position={[0,height+.006,0]} rotation={[Math.PI/2,0,0]} scale={[1.035,1,1]}>
        <torusGeometry args={[radius*(cut==="jeans"?1.002:1.012),cut==="jeans"?.0035:.005,6,80]}/>
        <meshStandardMaterial color={seamColor}/>
      </mesh>;
    })}
    {cut==="joggers" && [-.045,.045].map(offset=>
      <mesh key={offset}>
        <tubeGeometry args={[new THREE.CatmullRomCurve3(rings.slice(3).map(([r,y])=>new THREE.Vector3(offset,y,side*r))),60,.013,8,false]}/>
        <meshStandardMaterial color="#f8efd9"/>
      </mesh>)}
  </>;
}

// Cross sections from the toe box through the arch to the heel.
function Foot({side,ankleHeight}){
  const mesh=useMemo(()=>{
    const rings=[
      [0,.06,.10,.01],[.018,.027,.15,.115],[.07,.008,.195,.235],
      [.17,0,.228,.278],[.28,0,.25,.293],[.42,.016,.295,.261],
      [.56,.045,.392,.209],[.68,.033,.477,.187],
      [.79,.006,ankleHeight,.182],[.86,0,ankleHeight,.178],
      [.94,.012,.365,.154],[.986,.06,.265,.087],[1,.13,.16,.01]
    ];
    const points=[],indices=[],count=48;
    rings.forEach(([t,low,high,width],i)=>{
      for(let j=0;j<count;j++){
        const a=j*2*Math.PI/count;
        const rise=(1+Math.sin(a))*.5;
        const arch=Math.exp(-(((t-.55)/.16)**2));
        const inner=(1-side*Math.cos(a))*.5;
        points.push(t,low+(high-low)*rise+.056*inner*arch*(1-rise),
          width*Math.cos(a)-side*.05*(1-t)**3);
        if(i){
          const k=i*count+j,next=i*count+(j+1)%count;
          indices.push(k-count,k,next-count,next-count,k,next);
        }
      }
    });
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  },[side,ankleHeight]);
  return <mesh geometry={mesh}><meshStandardMaterial color="#f8d5a2" roughness={.86} side={THREE.DoubleSide}/></mesh>;
}

function Pair(props){
  const {shape,id}=props;
  const ankle=shape.section(id===5?.65:.796);
  const tilt=id===5?-.205:0;
  const base=Math.min(...Array.from({length:101},(_,i)=>{
    const {x,lower}=shape.section(i/100);
    return x*Math.sin(tilt)+lower*Math.cos(tilt);
  }));
  const x=ankle.x*Math.cos(tilt)-ankle.upper*Math.sin(tilt);
  const y=ankle.x*Math.sin(tilt)+ankle.upper*Math.cos(tilt)-base;
  const {length,size,inside}=props.fit;
  const reference=footCm(41);
  const shoeScale=footCm(size)/reference;
  const footScale=length/reference;
  const shoeWidth=Math.sqrt(shoeScale);
  const footWidth=Math.sqrt(footScale);
  const toe=shape.section(0);
  const toeX=toe.x*Math.cos(tilt)-toe.lower*Math.sin(tilt);
  const reach=(x-toeX)*.94*footScale;
  const height=y*shoeWidth;
  const shift=x*(1-shoeScale);
  const stance=props.fit.cut==="jeans" ? .61 : .52;
  return <group position={[0,-.83,0]}>
    {[-1,1].map(side=><group key={side} position={[-side*.26,0,side*stance]} rotation={[0,side*.12,0]}>
      <group position={[shift,0,0]} scale={[shoeScale,shoeWidth,shoeWidth]}>
        <group position={[0,-base,0]} rotation={[0,0,tilt]}><Upper {...props}/></group>
      </group>
      <group position={[x,height,0]} scale={[footWidth,1,footWidth]}><Leg cut={props.fit.cut} fabric={props.fit.fabric} side={side}/></group>
      {inside && <group position={[x-reach,.113*shoeWidth,0]} scale={[reach+.24*footScale,footWidth,footWidth]}>
        <Foot side={side} ankleHeight={height/footWidth}/>
      </group>}
      <mesh rotation={[-Math.PI/2,0,0]} position={[shift,0,0]} scale={[1.23*shoeScale,.49*shoeWidth,1]}>
        <circleGeometry args={[1,64]}/>
        <shaderMaterial transparent depthWrite={false}
          vertexShader="varying vec2 v; void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
          fragmentShader="varying vec2 v; void main(){gl_FragColor=vec4(.14,.09,.06,.45*(1.-smoothstep(.25,1.,length(v))));}"/>
      </mesh>
    </group>)}
  </group>
}

export function WornShoes({source,palette,spin,angle,fit}){
  const orbit=useRef(null);
  useEffect(()=>{
    if(orbit.current)orbit.current.setAzimuthalAngle(angle*Math.PI/180);
  },[angle]);
  return <Canvas camera={{position:[0,1.45,6.3],fov:36}} dpr={[1,2]} gl={{antialias:true}}>
    <hemisphereLight intensity={1.9} color="#fffaff" groundColor="#e4d0bd"/>
    <directionalLight position={[-4,6,4]} intensity={1.8}/>
    <directionalLight position={[2,3,-5]} intensity={1.1}/>
    <Model src={'/'+source.image+'.webp'} id={source.id} palette={palette} fit={fit} worn/>
    <OrbitControls target={[0,.52,0]} ref={orbit} enableDamping={false} autoRotate={spin} autoRotateSpeed={1.9} enablePan={false}
      minPolarAngle={.65} maxPolarAngle={1.53} minDistance={3.6} maxDistance={7.4}/>
  </Canvas>
}
