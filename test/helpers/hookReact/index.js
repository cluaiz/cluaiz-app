// A minimal hook runtime for hook tests without a DOM: one component, state updates batched to a microtask,
// effects after each render. Bundle a test with --alias:react=./test/helpers/hookReact to use it; mount(fn) returns
// { out, unmount }, where out is the hook's latest return value.
let cur=null;const slot=mk=>{const i=cur.i++;return cur.h[i]??(cur.h[i]=mk());};
const same=(a,b)=>a&&b&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
const R=module.exports={
 mount(fn){const c={h:[],i:0,fn,q:false,out:null,fx:[],renders:0,sched(){if(c.q||c.dead)return;c.q=true;queueMicrotask(()=>{c.q=false;c.render();});},
  render(){if(c.dead)return;c.i=0;c.fx=[];cur=c;c.renders++;c.out=fn();cur=null;const fx=c.fx;for(const f of fx)f.s.clean?.();for(const f of fx)f.s.clean=f.f()||undefined;},
  unmount(){c.dead=true;for(const s of c.h)s.clean?.();}};c.render();return c;},
 useState(init){const c=cur;const s=slot(()=>{const o={v:typeof init==='function'?init():init};o.set=x=>{const n=typeof x==='function'?x(o.v):x;if(!Object.is(n,o.v)){o.v=n;c.sched();}};return o;});return [s.v,s.set];},
 useRef(v){return slot(()=>({current:v}));},
 useCallback(f,d){const s=slot(()=>({}));if(!same(s.d,d)){s.d=d;s.f=f;}return s.f;},
 useMemo(f,d){const s=slot(()=>({}));if(!same(s.d,d)){s.d=d;s.f=f();}return s.f;},
 useEffect(f,d){const c=cur,s=slot(()=>({}));if(!d||!same(s.d,d)){s.d=d;c.fx.push({s,f});}},
 useSyncExternalStore(sub,get){const c=cur;const s=slot(()=>({}));if(!s.on){s.on=true;let l=get();s.clean=sub(()=>{const n=s.get();if(!Object.is(n,l)){l=n;c.sched();}});}s.get=get;return get();},
 useDebugValue(){},memo:x=>x,forwardRef:x=>x,createContext:v=>({v,Provider:{}}),useContext:c=>c.v,createElement(){return null},cloneElement(){},isValidElement:()=>false,createPortal:node=>node,Children:{},Fragment:{},lazy:x=>x,Component:class{},PureComponent:class{},createRef:()=>({current:null}),useId:()=>'i',startTransition:f=>f(),
};R.useLayoutEffect=R.useEffect;R.useInsertionEffect=R.useEffect;R.default=R;R.__esModule=false;R.version='19.2.7';R.jsx=R.jsxs=()=>null;R.useReducer=(r,i)=>{const [s,set]=R.useState(i);return[s,a=>set(x=>r(x,a))]};R.useImperativeHandle=()=>{};R.useTransition=()=>[false,f=>f()];R.useDeferredValue=x=>x;
