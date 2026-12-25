/** The drawings of the voice, one for each of VOICE_STYLES and in that order. The colours are premultiplied, and every edge ends in nothing. */
export const VOICE_SHADER = `#version 300 es
precision highp float;
// B: width of the message box under it, E: light where the two meet
// G: how far it is awake, H: the height of the voice from the left end to the right one
// Z: where each colour drifts now, for mesh(). K: the colour behind it all, M: the mascot as distances to its edge
// R: size of the place of the voice, O: its corner in the canvas. T: time, L: loudness, Q: soft light, LT: light theme, D: detail
uniform vec2 R,O;uniform float T,L,Q,LT,D,B,E,G;uniform int S,N;uniform vec3 C[16];uniform vec2 Z[16];uniform float H[64];uniform sampler2D M;uniform vec3 K;out vec4 o;
#define F (gl_FragCoord.xy-O)
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;float n=0.;for(int i=0;i<(D<.7?2:4);i++){s+=a*vn(p);n+=a;p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s/n;}
// the user's colours as one smooth run, 0..1 and back
vec3 pal(float x){x=abs(fract(x*.5)*2.-1.);x=1.-x;float f=x*float(N-1);int i=int(f);vec3 a=C[min(i,N-1)],b=C[min(i+1,N-1)];return sqrt(mix(a*a,b*b,fract(f)));}
// the same colours as soft clouds that drift through a ball: every place is a blend of all of them, so there are no stripes
vec3 mesh(vec2 q){vec3 s=vec3(0);float w=0.,k=3.4+.3*float(N);for(int i=0;i<N;i++){vec2 e=q-Z[i];float g=exp(-dot(e,e)*k);s+=C[i]*C[i]*g;w+=g;}return sqrt(s/max(w,1e-4));}
// the height of the voice at x, -1 the left end, 1 the right one
float amp(float x){x=clamp(x*.5+.5,0.,1.)*62.;int i=int(x);return mix(H[i],H[i+1],smoothstep(0.,1.,fract(x)));}
float wob(float a,float t){return .5*sin(a*2.+t)+.32*sin(a*3.-t*1.27+1.)+.18*sin(a*5.+t*.8+4.);}
vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
vec4 ink(vec3 c,float a){a=clamp(a,0.,1.);return vec4(c*a,a);}
vec3 turn(vec3 v){float a=T*.45,b=.42+.12*sin(T*.3);v.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*v.yz;v.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*v.xz;return v;}
// n points spread evenly over a ball: the number of the nearest one and how far it is (Keinert et al., Spherical Fibonacci Mapping, 2015)
vec2 near(vec3 v,float n){float G=1.6180339887,m=1.-1./n,ph=min(atan(v.z,v.x),3.14159),ct=v.y;float k=max(2.,floor(log(n*3.14159*2.236068*max(1e-4,1.-ct*ct))/log(G+1.)));
 float fk=pow(G,k)/2.236068;vec2 f=vec2(round(fk),round(fk*G)),ka=2.*f/n,kb=6.283185*(fract((f+1.)*G)-(G-1.));mat2 iB=mat2(ka.y,-ka.x,kb.y,-kb.x)/(ka.y*kb.x-ka.x*kb.y);
 vec2 g=floor(iB*vec2(ph,ct-m));float d=8.,j=0.;for(int s=0;s<4;s++){float i=clamp(dot(f,vec2(s&1,s>>1)+g),0.,n-1.),a=6.283185*fract(i*G),c=m-2.*i/n,sn=sqrt(max(0.,1.-c*c));vec3 w=vec3(cos(a)*sn,c,sin(a)*sn)-v;float sq=dot(w,w);if(sq<d){d=sq;j=i;}}return vec2(j,sqrt(d));}
// light that rises from y=0 like a mist: x from end to end, t how high
vec4 mist(float x,float y,float t,float a,float ends){vec4 c=vec4(0);if(y>.036+t*1.46)return c;for(int i=0;i<3;i++){float f=float(i),n=fbm(vec2(x*(3.2+f*1.3)+f*4.+T*.14*(f+1.),T*.22+f*3.)),top=(.035+t*(.45+n))*ends+1e-3;
 float k=1.-clamp(y/top,0.,1.);c=over(c,ink(pal(x*.5+.5+(n-.5)*.35+f*.1),k*k*(.6+.4*k)*a*ends));}return c;}
// the mascot: x is the distance to the edge of its fur, more than 0 inside, y its height. q: -1 to 1 over its width
// Read as a cubic from four readings, so the points of the texture are never seen
vec2 fur(vec2 q){vec2 n=vec2(textureSize(M,0)),u=vec2(.493+q.x*.42,.483-q.y*.42)*n-.5,f=fract(u);u-=f;vec2 a=1.-f,w0=a*a*a/6.,w1=2./3.-.5*f*f*(2.-f),w2=2./3.-.5*a*a*(2.-a),w3=f*f*f/6.,g0=w0+w1,g1=w2+w3,h0=(u-.5+w1/g0)/n,h1=(u+1.5+w3/g1)/n;
 return vec2(2.381,1)*(g0.y*(g0.x*texture(M,h0).rg+g1.x*texture(M,vec2(h1.x,h0.y)).rg)+g1.y*(g0.x*texture(M,vec2(h0.x,h1.y)).rg+g1.x*texture(M,h1).rg));}
// every round drawing stands on a ground made of the same thing as itself. P: from the middle of the edge, up is more than 0
vec4 ground(vec2 P,float x,float h,float ends,float px,float W){
 float y=P.y,a=0.;vec4 c=vec4(0);if(y>.62||ends<=0.)return c;vec3 k=pal(x*.5+.5);
 if(S==0){ // orb: rings that run over still water
  float d=length(vec2(P.x,y*3.4)),w=pow(.5+.5*cos(d*(W>2.?17.:27.)-T*3.),5.);a=(.10+.75*w)*exp(-y/(.025+.20*h))*(.25+.9*h)*ends;return ink(mix(k,vec3(1),LT>.5?0.:.35*w),a);
 }if(S==4){ // halo: the edge of a dark world with the light behind it
  float g=max(0.,1.-x*x),v=y-(.015+(.10+.13*L)*g),l=(1.-smoothstep(px*.8,px*2.6,abs(v)))*.9,o1=v>0.?exp(-v/(.018+.17*h)):exp(v*60.)*.6;return ink(mix(k,vec3(1),LT>.5?0.:clamp(l*.7+o1*o1*.25,0.,.8)),(l+o1*.62)*(.18+.95*h)*ends);
 }if(S==5){ // sphere: a sea of points that goes into the distance
  for(int j=0;j<7;j++){float d=float(j)/6.,z=(W>2.?.135:.072)*(1.-.52*d),i=floor(P.x/z+.5*float(j&1)+.5),bx=(i-.5*float(j&1))*z,v=clamp(bx/W,-1.,1.),e=1.-smoothstep(.5,1.,abs(v)),am=amp(v)*e,by=.022+.21*pow(d,.8)*(.35+.65*e)+.20*am*(.5+.5*sin(v*9.+d*5.-T*2.2)),rd=z*(.13+.15*am);
   c=over(c,ink(mix(K,mix(pal(v*.5+.5+d*.2),vec3(1),LT>.5?0.:.4*am),min(1.,(1.-.75*d)*(.25+.9*am))*e),(1.-smoothstep(rd-px,rd+px,length(P-vec2(bx,by))))*smoothstep(0.,.25,e)));}return c;
 }if(S==9){ // plasma: a current that jumps along the edge
  for(int i=0;i<3;i++){float n=float(i),q=P.x*(W>2.?1.6:3.4),j=.62*vn(vec2(q+n*9.,T*1.7+n))+.28*vn(vec2(q*3.7+n*3.,T*3.6))+.14*vn(vec2(q*11.,T*6.+n)),v=abs(y-.012-h*(.78-.2*n)*j*j*1.25),co=px*.8/(px*.8+v);c=over(c,ink(mix(k,vec3(1),LT>.5?0.:co*co*.8),(co*co*1.1+.010/(v+.016)*.34)*(1.-.25*n)*(.12+1.1*h)*ends*exp(-y*2.)));}return c;
 }if(S==11){ // voice: the same waves, low along the edge
  float wt=0.;vec3 sum=vec3(0);for(int i=0;i<7;i++){float n=float(i),v=(n/6.*2.-1.)*.66+.07*sin(T*(.5+.07*n)+n*2.),am=amp(v)*(1.-smoothstep(.5,1.,abs(v))),q=(x-v)/(.15+.05*sin(n*2.+T*.6)),hi=.012+.36*am*(.72+.28*sin(T*1.7+n*2.4))*exp(-q*q),g=clamp(y/max(hi,1e-3),0.,1.),m=1.-smoothstep(hi-px-.05*hi,hi+px,y),al=m*(.20+.34*g*g)+exp(-abs(y-hi)/(px*.9+.0025))*.30*smoothstep(.015,.07,hi);vec3 kk=pal(v*.5+.5+n*.13);sum+=kk*al;wt+=al;}
  return ink(mix(sum/max(wt,1e-3),vec3(1),LT>.5?0.:.5*smoothstep(.6,1.4,wt)),(1.-exp(-wt*1.5))*(.35+h)*ends);
 }if(S==12){ // mascot: threads of light that swing out to both ends and come together there
  float u=sqrt(x*x+.012),ta=smoothstep(1.,.45,u)*smoothstep(.02,.42,u),wt=0.;vec3 sum=vec3(0);for(int i=0;i<6;i++){float n=float(i)/5.,q=u*(W>2.?17.:5.2)-T*1.7+n*1.5,v=.014+(.02+.52*h)*ta*(.5+.5*sin(q))*(.35+.65*n),sl=(.02+.52*h)*ta*.5*cos(q)*(W>2.?17.:5.2)/W*(.35+.65*n),g=abs(y-v)/sqrt(1.+sl*sl),al=((1.-smoothstep(px*.5,px*1.8,g))*(.35+.55*n)+exp(-g*42.)*.16)*(.22+1.1*h);vec3 kk=pal(x*.5+.5+n*.22);sum+=mix(kk,vec3(1),LT>.5?0.:.30*n)*al;wt+=al;}
  return ink(sum/max(wt,1e-3),(1.-exp(-wt*1.4))*ends*exp(-max(0.,y-.4)*6.));
 }if(S==13){ // pulse: a row of small round bars, lower and lower to both ends
  float z=W>2.?.17:.078,i=floor(P.x/z+.5),v=clamp(i*z/W,-1.,1.),e=1.-smoothstep(.45,1.,abs(v)),rr=z*.20,am=amp(v)*e,t=.24*am*(.6+.4*vn(vec2(i*1.7,T*2.4)));vec2 q=vec2(P.x-i*z,y-rr*1.7);float sd=length(vec2(q.x,q.y-clamp(q.y,0.,t)))-rr;k=pal(v*.5+.5);
  float up=clamp(q.y/max(t,.02),0.,1.);return ink(mix(k,vec3(1),LT>.5?0.:.10+.38*up*am+.25*exp(-pow((q.x/rr+.35)/.3,2.))),((1.-smoothstep(-px*.7,px*.7,sd))*(.45+.50*up)+exp(-max(sd,0.)*38.)*.16)*(.22+.95*am)*e);
 } // cloud: a bank of clouds
 float m=0.,li=0.;for(int i=0;i<11;i++){float n=float(i),v=(n/10.*2.-1.)*.74+.04*sin(T*.3+n*2.3),e=1.-smoothstep(.55,1.05,abs(v)),am=amp(v)*e,ry=(.05+.27*am)*(.7+.5*hash(vec2(n,5.))),rx=max(W*(.12+.05*am),ry*1.25);vec2 q=vec2((P.x-v*W)/rx,(y-ry*.25)/ry);float g=1.-smoothstep(.45,1.12,length(q)+.22*(vn(q*2.2+n*5.+T*.12)-.5));g*=.30+.70*e;li=mix(li,clamp(.45+.5*q.y,0.,1.),g);m=1.-(1.-m)*(1.-g*.62);}
 return ink(mix(k,vec3(1),LT>.5?.25*li:.12+.50*li),m*(.28+.75*h)*ends);
}
// how far a light wind has moved the hair at q: a tuft swings as a whole from its root, a little, and those beside it follow. The ears lean, and twitch now and then
vec2 wind(vec2 q){float t=T*1.5,side=sign(q.x);vec2 e=q-vec2(0,-.05);float r=length(e);e/=max(r,1e-3);
 float ear=smoothstep(.05,.30,q.y)*smoothstep(.26,.44,abs(q.x)),tip=smoothstep(.55,1.10,r)*(1.-ear),sw=.040*sin(t+e.x*1.1-e.y*.7)+.018*sin(t*1.9+e.x*2.2+1.);vec2 d=vec2(-e.y,e.x)*sw*tip*(1.+.6*L);
 d.x+=(.022*sin(t*.9+.6)+.010*sin(t*2.1))*smoothstep(.10,-.45,q.y)*(1.-smoothstep(.45,.75,abs(q.x)))+.040*sin(t*1.1)*smoothstep(.36,.72,q.y)*(1.-smoothstep(.18,.36,abs(q.x)));
 float tw=fract(T*.10+.5*step(0.,q.x)),flick=smoothstep(0.,.015,tw)*(1.-smoothstep(.02,.07,tw))*sin(tw*170.);return d+vec2(q.y-.10,-(abs(q.x)-.45)*side)*(.018*sin(t*.7+side)+.03*side*L+.05*flick)*ear;}
void main(){
 // In a call every drawing stands on the message box and goes from one end of it to the other, in the small form and in the large one: only U, its height, grows
 bool low=B>1.;float U=low?min(R.y,.8*B):R.y,W=.5*(low?B:R.x)/U,px=1.5/U;vec2 P=vec2(F.x-.5*R.x,F.y)/U,p=P-vec2(0,low?.46:.5);
 float x=P.x/W,u=min(abs(x),1.),ends=1.-smoothstep(.5,1.,u),h=amp(x)*ends,wide=!low?.5:B<240.?.45:1.;vec4 c=vec4(0);bool ball=S==0||S==4||S==5||S==9||S>10&&S<15;
 if(ball){float k=max(1.,1.1*U/(low?B:R.x));p*=k;px*=k;} // a round one is no wider than the message box, with its light
 // Most of the place is empty. What is far from a round one or high over a flat one is not worked out: the graphics card is shared with the models
 if(low&&(ball?length(p)>(S==12?.66:.51):P.y>(S==8?.95:1.5*h+.3))){}
 else if(S==0){ // orb: a ball of glass with light that flows in it, swells with the voice
  float a=atan(p.y,p.x),r=.335+.05*L;r+=(.002+.018*L)*wob(a,T*1.1)+.012*(amp(cos(a))-L);float d=length(p)/r,m=1.-smoothstep(1.-2.*px/r,1.,d);vec2 q=p/r;float z=sqrt(max(0.,1.-d*d));
  // the ball bends what is in it; the veins are where two slow streams meet
  vec2 w=q*(1.-.42*z),s=vec2(vn(w*1.2+T*.22),vn(w*1.2-T*.18+5.));float f=vn(w*.9+1.7*s+vec2(T*.10,-T*.07)),v1=exp(-pow((f-.42)*7.,2.)),v2=exp(-pow((f-.70)*9.,2.)),veins=v1+.7*v2,fine=1.-smoothstep(.003,.016,px),hair=fine*pow(.5+.5*cos(f*58.+2.*s.x),4.)*smoothstep(.02,.5,veins)+.5*fine*pow(.5+.5*cos(f*61.-9.*s.y+T*.3),9.)*(1.-veins*.6),rim=pow(1.-z,2.4),df=max(0.,dot(vec3(q,z),normalize(vec3(-.45,.62,.64))));
  vec3 k=mesh(w),back=mesh(-w),b;vec2 e=q-vec2(-.34,.50);e=vec2(e.x*.82+e.y*.57,-e.x*.57+e.y*.82);float box=1.-smoothstep(.35,1.,length(e/vec2(.40,.17))),low1=exp(-dot(q-vec2(.26,-.52),q-vec2(.26,-.52))*6.);
  if(LT>.5){b=mix(vec3(.97),k,clamp(.30+.34*veins*(.5+.5*G)+.45*(1.-df),0.,1.));b=mix(b,k*.72,rim*.85);b=mix(b,k*.8,hair*.16);b=mix(b,vec3(1),.8*box+.25*low1);}
  else{b=k*(.13+.26*df+.12*G)+k*veins*(.30+.42*G+.45*L)*(.35+.65*z)+vec3(1)*v1*v1*v1*.12*(G+L)*z+mix(back,vec3(1),.22)*rim*(.85+.25*G)+back*low1*(.16+.30*G)+mix(k,vec3(1),.45)*hair*(.05+.11*G+.14*L)*z+pal(z*1.7+a*.16+T*.05)*pow(1.-z,1.3)*z*(.22+.25*G);b=1.-exp(-1.15*b);b=mix(b,vec3(1),.42*box);}
  c=ink(min(b,1.),m);float g=exp(-max(0.,d-1.)*(7.-2.*L))*(.05+.12*G+.26*L)*Q;c=over(c,ink(mesh(q/max(d,1.)),g*(1.-smoothstep(.36,.5,length(p)))));
 }else if(S==1){ // silk: two cloths of fine threads that turn over each other
  float at=low?P.y:p.y,n=D<.7?8.:12.,top=0.;for(int j=0;j<2;j++)for(int i=0;i<12;i++){float f=float(i)/(n-1.);if(f>1.)break;float g=float(j),s=x*(8.+g*3.)*wide+T*(1.-g*.35)+f*1.5+g*2.4,fold=.5+.5*sin(x*4.*wide-T*.5+f*2.6+g*1.7),y=low?h*(.10+.86*(.5+.5*sin(s))*(.30+.70*fold))+.010+.012*f:.44*h*sin(s)*(.25+.75*fold);
   float line=1.-smoothstep(px*.45,px*1.5,abs(at-y));top=max(top,abs(y));if(line>0.)c=over(c,ink(mix(pal(x*.5+.5+f*.12+g*.25),vec3(1),LT>.5?0.:.22*fold*f),line*(.28+.62*f)*(1.-.35*g)*ends));}
  float in1=abs(at)/max(top,1e-3);c=over(c,ink(pal(x*.5+.5),((1.-smoothstep(.2,1.05,in1))*.26+exp(-max(0.,abs(at)-top)*16.)*.16*Q*(.2+h))*ends));
 }else if(S==2){ // aurora: light that rises from the edge of the input
  float y=low?P.y:F.y/R.y;c=mist(x*wide,y,1.05*h,.66,ends);c*=.62+.38*vn(vec2(x*46.*wide+3.*vn(vec2(x*5.,T*.3)),T*.5+y*.8));c=over(c,ink(pal(x*.5+.5),exp(-y*26.)*(.10+.5*h)*ends));
 }else if(S==3){ // bars: a sound level from end to end
  float st=B>1.&&B<240.?B/17.:low?max(8.,B/76.):max(4.,R.x/22.),i=floor((F.x-.5*R.x)/st+.5),v=clamp(i*st/U/W,-1.,1.),e=1.-smoothstep(.55,1.,abs(v)),w=st*.25;vec2 q=vec2(F.x-.5*R.x-i*st,F.y-(low?w*1.6:.5*R.y));
  float t=(low?.84:.42)*amp(v)*e*(.55+.45*vn(vec2(i*1.7,T*2.2)))*U,d=low?length(vec2(q.x,q.y-clamp(q.y,0.,t)))-w:length(vec2(q.x,max(0.,abs(q.y)-t)))-w;
  c=ink(pal(.5+.5*v),(1.-smoothstep(-.6,.6,d))*e*(low?mix(.5,1.,clamp(q.y/max(t,1.),0.,1.)):1.));
 }else if(S==4){ // halo: a dark hole with a wheel of light around it. The wheel passes in front of it, and its far side is seen bent over the top, as light is near a black hole
  float ti=.16+.03*sin(T*.3),rs=.172+.012*L;vec2 q=mat2(cos(ti),sin(ti),-sin(ti),cos(ti))*p;float r=length(q);vec2 e=q/max(r,1e-4);vec3 sum=vec3(0);float wt=0.;
  // the wheel, seen nearly from its side
  vec2 g=vec2(q.x,q.y/.205);float R1=length(g);vec2 u=g/max(R1,1e-4);float cs=cos(T*.55),sn=sin(T*.55);vec2 u2=vec2(u.x*cs+u.y*sn,-u.x*sn+u.y*cs);float tone=(R1-.20)/.30,fade=smoothstep(.0,.07,tone)*pow(max(0.,1.-tone),1.35);
  if(fade>0.){float n1=fbm(u2*2.1+vec2(R1*13.,-R1*8.)),n2=vn(vec2(R1*74.+n1*3.,u2.x*1.5)),n3=vn(u2*7.+R1*vec2(31.,-23.)),st=.30+.95*n1*n1*2.+.42*(n2-.35)+.30*(n3-.5),run=amp(1.-clamp(tone,0.,1.)*1.6),
   behind=q.y>0.?smoothstep(rs*.99,rs*1.03,r):1.,near=1.+.55*clamp(-u.x,-1.,1.)*.8,al=max(0.,st)*fade*behind*near*(.75+.35*G+1.15*run);vec3 k=pal(.12+.75*tone+.18*(n1-.5));sum+=mix(k,vec3(1),LT>.5?0.:clamp(.75*exp(-tone*4.5)+.25*al*al,0.,.85))*al*1.5;wt+=al*1.5;}
  // its far side, bent over the hole and, weaker, under it
  float o1=r-rs;if(o1>0.){vec2 w2=vec2(e.x*cs+abs(e.y)*sn,abs(e.y)*cs-e.x*sn);float n1=fbm(w2*2.4+vec2(r*24.,-r*17.)),n2=vn(vec2(r*120.+n1*4.,e.x*2.)),up=.30+.70*smoothstep(-.25,.65,e.y),wide1=.026+.018*G+.034*amp(e.x),al=exp(-pow(max(0.,o1-.012)/wide1,1.35))*smoothstep(0.,.014,o1)*(.45+1.1*n1+.35*(n2-.5))*up*(1.-.40*e.x)*(.70+.35*G+.55*L);
   vec3 k=pal(.20+o1*4.2+.15*(n1-.5));sum+=mix(k,vec3(1),LT>.5?0.:.55*exp(-o1*26.))*al*1.25;wt+=al*1.25;
   float ring=(1.-smoothstep(px*.5,px*2.,abs(o1-.006)))*.95+exp(-abs(o1-.006)*130.)*.45;sum+=mix(pal(.3+.2*e.x),vec3(1),LT>.5?0.:.8)*ring*(.55+.25*G+.3*L);wt+=ring*(.55+.25*G+.3*L);}
  float gl=exp(-max(0.,o1)*(13.-4.*L))*(.05+.11*G+.24*L)*Q*step(0.,o1)*(1.-smoothstep(.38,.5,length(p)));vec3 kg=mesh(p*2.);sum+=kg*gl;wt+=gl;
  float mx=max(sum.r,max(sum.g,sum.b));c=LT>.5?ink(sum/max(wt,1e-3)*.92,1.-exp(-wt*1.5)):ink((1.-exp(-1.35*sum))/max(1.-exp(-1.35*mx),1e-3),1.-exp(-1.35*mx));c*=1.-smoothstep(.46,.51,length(p));
  c=over(c,ink(LT>.5?mesh(p)*.10:vec3(0),1.-smoothstep(rs-px,rs+px,r)));
 }else if(S==5){ // sphere: a globe of fine points; bands of light stream over it, and the voice lifts them
  float a=atan(p.y,p.x),r=.345+.03*L+.012*(vn(vec2(cos(a),sin(a))*2.+T*.4)-.5)*(1.+3.*L);vec2 q=p/r;float d2=dot(q,q),n=R.y>300.?1500.:R.y>150.?620.:210.;c=vec4(0);
  if(d2<1.){float z=sqrt(1.-d2),step1=sqrt(12.566/n);vec3 v=turn(vec3(q,z));vec2 h=near(v,n);float ga=6.283185*fract(h.x*1.6180339887),cy=1.-1./n-2.*h.x/n,sn=sqrt(max(0.,1.-cy*cy));vec3 w=vec3(cos(ga)*sn,cy,sin(ga)*sn);
    float fl=vn(w.xy*2.2+vec2(T*.25,w.z*1.7))+.5*vn(w.yz*4.1-T*.2),band=pow(.5+.5*sin(w.y*4.5+fl*5.5-T*1.1),2.5),wave=amp(q.x),on=clamp(band*(.55+.45*G)+.9*wave*(.4+.6*band),0.,1.);
    float k=.095+.27*on+.03*hash(vec2(h.x,2.)),so=.7*px/r/step1/max(z,.22),m=1.-smoothstep(k-so,k+so,h.y/step1),lit=(.20+.80*on)*(.45+.55*z),glow=exp(-pow(h.y/step1/(k+.16),2.))*on*.22;
    vec3 col=mesh(q*.75+.25*(on-.5));c=over(c,ink(mix(col,vec3(1),LT>.5?0.:.42*on*on*z),max(m,glow)*lit));}
  float d=length(p),rim=exp(-abs(d-r)*30.);vec3 k=mesh(q/max(1.,length(q))*.85);c=over(c,ink(k,(rim*(.10+.10*G+.22*L)+exp(-max(0.,d-r)*13.)*step(r,d)*(.04+.22*L)+(1.-smoothstep(0.,r,d))*.07)*Q*(1.-smoothstep(.40,.49,d))));
 }else if(S==6){ // dots: a soft hill of points; far from the voice there are none
  float g=B>1.&&B<240.?B/20.:low?max(7.,U/36.):R.y/13.;vec2 q=vec2(F.x-.5*R.x,F.y-(low?g*.5:.5*R.y)),i=floor(q/g+.5);if(low)i.y=max(0.,i.y);q-=i*g;vec2 b=i*g/U;float v=clamp(b.x/W,-1.,1.),e=1.-smoothstep(.5,1.,abs(v));
  float t=.02+(low?.72:.40)*amp(v)*e*(.65+.35*vn(vec2(v*14.,T*1.6))),k=exp(-pow(abs(b.y)/t,2.)),far=exp(-abs(b.y)/(t*1.5+.02)),r=g*(.10+.27*max(k,far*.45));
  c=ink(pal(.5+.5*v+b.y*.2),(1.-smoothstep(r-.7,r+.7,length(q)))*(.95*k+.35*far*(1.-k))*e);
 }else if(S==7){ // line: one thread, straight when nobody talks
  float s=sqrt(x*x+.006)*21.*wide-T*3.2,m=.65+.35*sin(x*7.+T),y=low?.8*h*m*(.5+.5*cos(s))+.014:.42*h*m*cos(s),sl=(low?.4:.42)*h*21.*wide/W*abs(sin(s)),at=low?P.y:p.y,gap=abs(at-y),d=gap/sqrt(1.+sl*sl);vec3 k=pal(.5+.5*x);
  c=ink(mix(k,vec3(1),LT>.5?0.:.30),(1.-smoothstep(px*.7,px*2.1,d))*ends);
  // two quieter threads follow the first one
  for(int i=1;i<3;i++){float f=float(i),s2=s+f*.55,y2=(low?.8*h*m*(.5+.5*cos(s2))*(1.-.2*f)+.014:.42*h*m*cos(s2)*(1.-.2*f)),l2=sl*abs(sin(s2))/max(abs(sin(s)),.05)*(1.-.2*f);c=over(c,ink(k,(1.-smoothstep(px*.5,px*1.7,abs(at-y2)/sqrt(1.+l2*l2)))*(.6-.2*f)*ends));}
c=over(c,ink(k,(exp(-gap*14.)*(.10+.5*h)*Q+(at*y>0.&&abs(at)<abs(y)?.22*abs(at/y):0.))*ends));
 }else if(S==8){ // liquid: clear drops that rise from the box, melt together and sink back
  float f=0.,z=min(.17,W*.19),sw=1e-4,one=0.;vec2 gr=vec2(0),nb=vec2(0);for(int i=0;i<9;i++){float n=float(i),cx=(n/8.*2.-1.)*.84+.05*sin(T*.5+n*2.1),hi=amp(cx),e=1.-smoothstep(.6,1.05,abs(cx));// the voice throws it up, each drop to its own height; without it all lie in the box
   float own=.30+.36*hash(vec2(n,8.))+.05*sin(T*(1.+.13*n)+n*2.4);vec2 v=P-vec2(cx*W+.010*L*sin(T*5.+n*2.),-.06+hi*e*own);float q=z*(.50+.45*hash(vec2(n,3.)))*(.42+.42*hi)*(.4+.6*e);v*=vec2(1.+.07*hi*sin(T*6.+n*1.7),1.-.07*hi*sin(T*6.+n*1.7));float dd=dot(v,v)+1e-4,b=q*q/dd;f+=b;gr-=2.*b/dd*v;
   // how the surface leans here: each drop is a ball, and where two meet they pass into each other
   float we=exp(clamp((q*q-dd)/(q*q)*3.2,-14.,3.2))*q;nb+=v/(q*1.12)*we;sw+=we;one=max(one,we);}
  // splashes: small drops that a loud sound throws higher than the rest
  for(int i=0;i<4;i++){float n=float(i),cx=((n+.5)/2.-1.)*.62+.03*sin(T+n*3.),hi=amp(cx);if(hi<.40)continue;vec2 v=P-vec2(cx*W,-.02+(hi*hi*(.62+.30*hash(vec2(n,5.)))));float q=z*.22*(.6+.6*hash(vec2(n,6.)))*smoothstep(.40,.62,hi),dd=dot(v,v)+1e-4;f+=q*q/dd;gr-=2.*q*q/(dd*dd)*v;float we=exp(clamp((q*q-dd)/(q*q+1e-6)*3.2,-14.,3.2))*q;nb+=v/(q*1.12+1e-4)*we;sw+=we;one=max(one,we);}
  float fl=1.15*exp(-(P.y-.035*L*(1.+.5*sin(x*7.-T*3.)))*(low?15.:9.))*ends;f+=fl;gr.y-=fl*15.;float wf=exp(-P.y*22.)*.06*ends;nb+=vec2(0,.55)*wf;sw+=wf;
  float w=max(length(gr)*px,1e-3),m=smoothstep(1.-w,1.+w,f)*ends,rimm=1.-smoothstep(1.,1.75,f);vec2 n=mix(nb/sw,-normalize(gr+1e-5),rimm*.80);n*=min(1.,.985/max(length(n),1e-3));float zz=sqrt(1.-dot(n,n));vec3 v3=vec3(n,zz),k=pal(x*.5+.5+.14*P.y+.05*n.x),k2=pal(x*.5+.62+.10*n.y);
  // light comes from the top left, shines through and gathers at the bottom right; the rim mirrors the room
  float win=smoothstep(.925,.955,dot(v3,normalize(vec3(-.46,.62,.62))))*(.55+.45*smoothstep(-.6,-.2,n.x)),spot=smoothstep(.982,.992,dot(v3,normalize(vec3(.42,.46,.78)))),thr=pow(max(0.,dot(v3,normalize(vec3(.38,-.66,.62)))),3.5),fr=pow(1.-zz,2.1),sky=smoothstep(-.1,.9,n.y);
  // a lamp is mirrored on a drop, never in the fold between two
  one=smoothstep(.62,.88,one/sw)*(1.-smoothstep(.55,1.,rimm));win*=one;spot*=one;
  vec3 b;if(LT>.5){b=mix(k,vec3(1),.42)*(.80+.20*zz);b=mix(b,k*.62,fr*.75);b=mix(b,mix(k2,vec3(1),.55),thr*.55);b=mix(b,vec3(1),clamp(win*.85+spot*.7,0.,1.));}
  else{b=k*(.13+.10*zz+.16*sky)+k2*thr*(.75+.30*G+.45*L)+mix(k,vec3(1),.30)*fr*(.80+.25*G)+mix(k,vec3(1),.5)*exp(-(f-1.)*(f-1.)*90.)*.30;b=1.-exp(-1.55*b);b=mix(b,vec3(1),clamp(win*.62+spot*.45,0.,1.));}
  // the water between the drops is darker than they are
  if(LT<.5)b*=1.-.42*exp(-max(P.y,0.)*7.)*(1.-one);
  c=ink(min(b,1.),m*.97);c=over(c,ink(k,smoothstep(.35,1.,f)*.20*Q*ends));
 }else if(S==9){ // plasma: threads of lightning in a ball of glass, they reach out with the voice
  float r=.365+.015*L,a=atan(p.y,p.x),d=length(p),t=d/r;vec2 q=p/r;vec3 sum=vec3(0),kb=mesh(q*.8);float wt=0.;
  if(t<1.02)for(int i=0;i<(D<.7?6:9);i++){float n=float(i),b=n*2.39996+T*(.10+.03*n)*(mod(n,2.)<1.?1.:-1.)+.9*sin(T*.37+n*1.7),jag=(vn(vec2(t*3.6+n*9.,T*1.1+n))-.5)*1.9*t+(vn(vec2(t*13.+n*5.,T*3.4))-.5)*.42*t,da=mod(a-b-jag+3.14159,6.28318)-3.14159,far=abs(da)*max(d,.004),on=(.18+.34*G+1.25*amp(cos(b)))*(.55+.45*vn(vec2(T*2.6+n*7.,n)))*step(abs(da),1.5);
   float th=.0011+.6*px*.5,co=th/(far+th),gl=.012/(far+.020),end=exp(-pow((t-1.)*9.,2.))*exp(-da*da*16.),v=on*((co*co*1.5+gl*.42)*smoothstep(.06,.22,t)*(1.-.35*t)+end*.55);vec3 k=pal(n*.19+t*.35+T*.03);sum+=mix(k,vec3(1),LT>.5?0.:clamp(co*co*.85,0.,.85))*v;wt+=v;}
  float hub=exp(-pow(d/(.028+.016*L),2.)),hg=exp(-d*13.)*(.28+.25*G+.5*L);sum+=mix(kb,vec3(1),LT>.5?.1:.8)*hub*1.4+kb*hg;wt+=hub*1.4+hg;
  float z=sqrt(max(0.,1.-t*t)),ri=pow(1.-z,2.6)*step(t,1.),in1=1.-smoothstep(1.-2.*px/r,1.,t);vec2 h=q-vec2(-.36,.50);h=vec2(h.x*.82+h.y*.57,-h.x*.57+h.y*.82);float box=(1.-smoothstep(.2,1.,length(h/vec2(.34,.12))))*.30;
  vec3 gk=mix(mesh(-q*.9),vec3(1),.30);sum=(sum+gk*ri*(.55+.25*G)+kb*.07*(1.-z*.6)+vec3(1)*box)*in1;wt=(wt+ri*.6+.10+box)*in1;
  c=LT>.5?ink(sum/max(wt,1e-3),1.-exp(-wt*1.3)):ink((1.-exp(-1.5*sum))/max(1.-exp(-1.5*max(sum.r,max(sum.g,sum.b))),1e-3),1.-exp(-1.5*max(sum.r,max(sum.g,sum.b))));
  c=over(c,ink(mesh(q/max(t,1.)),exp(-max(0.,d-r)*15.)*(.03+.10*G+.24*L)*Q*(1.-smoothstep(.40,.5,d))));
 }else if(S==10){ // sparks: small lights that rise as high as the voice
  float cell=(B>1.&&B<240.?B/13.:clamp(U*.085,13.,34.));for(int i=0;i<(D<.7?2:4);i++){float n=float(i),z=cell*(1.+.35*n);vec2 g=vec2((F.x-.5*R.x)/z+n*17.3,(low?F.y:F.y-.25*R.y)/z-T*(1.1+.45*n)),id;g.y+=hash(vec2(floor(g.x),n))*9.;id=floor(g);vec2 v=fract(g)-.5;float h1=hash(id+n*7.),h2=hash(id+31.+n);
   v-=.46*(vec2(h1,h2)-.5)+vec2(.05*sin(T*2.+h1*6.28),0);float dd=length(v)*z,in1=1.-smoothstep(.10,.24,length(v)),rad=(.9+1.9*h2*h2)*max(1.,U/260.),top=.05+.95*h*(.45+.75*h1),k=1.-smoothstep(.15,1.,P.y/top),tw=.55+.45*sin(T*(3.+4.*h2)+h1*40.);
   c=over(c,ink(mix(pal(x*.5+.5+.2*(h1-.5)),vec3(1),LT>.5?0.:.45*h2),((1.-smoothstep(rad-.6,rad+.7,dd))+.5*exp(-dd/(rad*1.6)))*in1*step(.18,h1)*k*tw*ends));}
 }else if(S==11){ // voice: a ball of clear glass with the sound of the voice in it; in silence one calm line
  float r=.375+.018*L,d=length(p),t=d/r;vec2 q=p/r;vec3 kb=mesh(q*.8),sum=vec3(0);float wt=0.;
  if(t<1.02){float room=sqrt(max(0.,1.-q.x*q.x)),env=smoothstep(1.,.35,abs(q.x));for(int i=0;i<6;i++){float n=float(i),v=.52*sin(T*(.42+.06*n)+n*2.4),wd=.25+.09*sin(n*1.9+T*.5),e=(q.x-v)/wd,hi=min(.80*room,(.018+(1.45-.10*n)*amp(v*1.1)*(.70+.30*sin(T*(1.9+.2*n)+n*1.8))*exp(-e*e))*env),ay=abs(q.y),pq=px/r,g=clamp(ay/max(hi,1e-3),0.,1.),m=1.-smoothstep(hi-pq-.07*hi,hi+pq,ay),big=smoothstep(.03,.14,hi),fw=max(pq/max(hi,1e-3),1e-3)*4.,ln1=(1.-smoothstep(.10,.10+fw*1.4,abs(fract(g*4.+.5)-.5)))*step(.18,g)*m*(1.-smoothstep(.25,.7,fw)),al=m*(.10+.30*g*g*g)+ln1*.16*big+exp(-abs(ay-hi)/(pq*.75+.0028))*.55*big+exp(-abs(ay-hi)*26.)*.07*big;vec3 k=pal(n*.21+.15*q.x+T*.03);k=mix(k,vec3(1),LT>.5?0.:.30*g*g*g*g*m);sum+=k*al;wt+=al;}
   float ln=(exp(-abs(q.y)/(.0055+.006*L))+.35*exp(-abs(q.y)/(.022+.02*L)))*env*(.80+.20*sin(q.x*5.-T*2.)),gl=exp(-abs(q.y)*(9.-4.*L))*env*(.16+.12*G+.35*L);sum+=mix(kb,vec3(1),LT>.5?0.:.75)*ln*.8+kb*gl;wt+=ln*.8+gl;}
  // the glass: bright where it is seen from the side, a window mirrored at the top left, a crescent where the light gathers at the bottom, and a second rim from its thickness
  float z=sqrt(max(0.,1.-t*t)),in1=1.-smoothstep(1.-2.*px/r,1.,t),an=atan(q.y,q.x),lit=.5+.5*cos(an-2.2),lo=.5+.5*cos(an+1.15),ri=pow(1.-z,3.2)*(.35+.65*max(lit,.8*lo)),r2=exp(-pow((t-.955)/.012,2.))*(.16+.55*lit*lit*lit+.35*lo*lo*lo*lo),edge1=exp(-(1.-min(t,1.))*r/(px*1.1))*(.30+.55*lit*lit);
  vec2 hq=q-vec2(-.40,.60);hq=vec2(hq.x*.83+hq.y*.55,-hq.x*.55+hq.y*.83);hq.y+=hq.x*hq.x*.55;float gloss=(1.-smoothstep(.55,1.,length(hq/vec2(.33,.085))))*(.30+.35*smoothstep(-.3,.3,hq.x)),dot1=exp(-dot(q-vec2(.44,.66),q-vec2(.44,.66))*900.)*.55,cres=smoothstep(.62,.93,t)*(1.-smoothstep(.93,.985,t))*pow(max(0.,cos(an+1.35)),5.)*(.34+.25*G+.35*L);
  float lwt=smoothstep(.6,1.9,wt);vec3 white=mix(sum/max(wt,1e-3),vec3(1),LT>.5?0.:.62*lwt),gk=mix(mesh(q*.95),vec3(1),.30),ge=mix(pal(an/6.2832*2.+T*.03),vec3(1),.35);float a1=1.-exp(-wt*1.45),a2=clamp(ri*(.75+.25*G)+r2+edge1+cres,0.,1.),a3=clamp(gloss+dot1,0.,1.);
  c=over(ink(LT>.5?vec3(1):mix(gk,vec3(1),.8),a3*in1),over(ink(mix(gk,ge,smoothstep(.85,1.,t)),a2*in1),ink(white,a1*in1)));
  // the light of the wave lies on the glass behind it
  c=over(c,ink(kb,in1*((LT>.5?.09:.045)+(.05+.10*G+.25*L)*exp(-dot(q*vec2(.9,1.5),q*vec2(.9,1.5))*1.8)+.08*(1.-z))));
  c=over(c,ink(mesh(q/max(t,1.)),exp(-max(0.,d-r)*15.)*(.04+.10*G+.26*L)*Q*(1.-smoothstep(.41,.5,d))));
 }else if(S==12){ // the mascot: a round body of pearl. Its eyes blink, follow the light and open with the voice
  vec2 q=p-vec2(0,.010*sin(T*1.1)+.018*L);float ti=.035*sin(T*.6)+.05*(amp(.6)-amp(-.6));q=mat2(cos(ti),sin(ti),-sin(ti),cos(ti))*q;q/=.43*vec2(1.+.015*L,1.+.045*L);q.x+=.03*sin(T*2.3)*smoothstep(.35,.9,q.y)*sign(q.x)*L;
  vec2 still=q;q+=wind(q);float s=px/.43;vec2 ff=fur(q),h=vec2(.017,0);
  // single hairs: they run from the crown to the tips; there they part a little, and the tuft keeps its shape
  vec2 cr=q-vec2(-.06,.62);float an=atan(cr.x,-cr.y),ra=length(cr*vec2(.92,1.)),fine=1.-smoothstep(.006,.030,s),bend=an+.05*sin(ra*5.+an*3.),h1=vn(vec2(bend*30.,ra*1.1)),h2=vn(vec2(bend*74.,ra*1.7+7.)),h3=vn(vec2(bend*150.,ra*2.3+3.)),far=smoothstep(.12,.45,ra),th=mix(.5,h1,.4+.6*far)*.45+mix(.5,h2,far)*.35+mix(.5,h3,far)*.20,isear=max(smoothstep(.10,.28,q.y)*smoothstep(.30,.42,abs(q.x)),smoothstep(-.04,.08,q.y)*smoothstep(.60,.74,abs(q.x))),hair=1.-isear;
  float ends1=smoothstep(.45,.85,ra)*hair*fine,f=ff.x+((h2-.5)*.012+(h3-.5)*.008+(h1-.5)*.008)*ends1*(1.-smoothstep(.0,.06,abs(ff.x))),in1=smoothstep(-s*1.15,s*1.15,f);vec2 gr=vec2(fur(q+h.xy).y-fur(q-h.xy).y,fur(q+h.yx).y-fur(q-h.yx).y)/.026;
  vec3 n=normalize(vec3(-gr*.62,1.));vec3 k=mesh(q*.9+n.xy*.18),li=normalize(vec3(-.42,.70,.58));float df=.5+.5*dot(n,li),up=smoothstep(-.9,.8,q.y),ri=pow(1.-n.z,1.6);
  // threads of the hair run away from the crown; the light lies on them as one broken band
  float mane=smoothstep(.05,.16,ra)*hair*(1.-smoothstep(.50,.80,q.y)),lock=vn(vec2(bend*9.,ra*.8+2.));
  float bandp=ra-.40-.09*(th-.5)*2.*fine-.02*sin(T*.7),band=exp(-pow(bandp/.052,2.))*mane*(1.-smoothstep(.70,1.15,abs(q.x)))*(.6+.4*df),soft=smoothstep(.62,.98,dot(n,normalize(vec3(-.38,.62,.72)))),spot=pow(max(0.,dot(n,normalize(li+vec3(0,0,1)))),60.);
  vec3 dk=LT>.5?k*.62:k*.20,md=LT>.5?mix(k,vec3(1),.25):k*.80,hi=mix(k,vec3(1),LT>.5?.80:.62),b=mix(dk,md,smoothstep(.20,.72,df*(.72+.28*up)));b=mix(b,hi,soft*soft*.42*(.7+.3*G));
  b*=1.-fine*mane*(.62*(1.-smoothstep(.25,.68,th))+.22*(1.-smoothstep(.2,.6,lock)))*(1.-soft*.35);b+=hi*fine*mane*pow(th,3.)*(LT>.5?.05:.34)*(.35+.65*df);b=mix(b,mix(hi,vec3(1),.55),clamp(band*(.55+.25*G+.3*L),0.,.9));vec3 rc=mix(mesh(-q*.9),vec3(1),.30);b+=(LT>.5?-.16*k:rc*(.50+.30*G+.35*L))*ri*smoothstep(-.35,.6,dot(n.xy,vec2(.72,-.45)));b+=(LT>.5?vec3(.1):rc*.22)*ri;b+=vec3(1)*spot*.35;
  // the inside of the ears: a hollow of soft short hair, darker towards its edge
  vec2 eq=vec2(abs(q.x+.008)-.645,q.y-.405);eq=vec2(eq.x*.96-eq.y*.26,eq.x*.26+eq.y*.96);float hol=1.-smoothstep(.92,1.,length(eq/vec2(.235,.325))),dp=clamp(-f/.13,0.,1.),st=vn(vec2(eq.x*34.+eq.y*5.,eq.y*4.));vec3 ki=mix(mesh(-q*.8),k,.35),be=LT>.5?mix(ki,vec3(1),.18)*(.50+.28*dp):mix(ki,vec3(1),.10)*(.17+.40*dp*dp+.14*dp*smoothstep(.3,-.3,eq.y))*(.72+.28*G);be*=1.-.30*st*fine*dp;be+=(LT>.5?.05:.10)*ki*smoothstep(.55,.95,st)*dp*fine;
  // the eyes: in the logo at (365,714) and (612,714), 37 x 68
  float bt=fract(T*.19),bl=1.-(smoothstep(.0,.016,bt)-smoothstep(.030,.052,bt)),look=clamp((amp(.6)-amp(-.6))*1.6,-1.,1.),ey=1e3;vec2 at1=vec2(0);for(int i=0;i<2;i++){vec2 e=still-vec2((i==0?-.325:.249)+look*.045,-.515);vec2 es=vec2(.090,mix(.017,.158*(.90+.10*G+.26*L),bl));e.y+=(1.-bl)*(e.x*e.x*9.-.035);float d1=(length(e/es)-1.)*min(es.x,es.y);if(d1<ey){ey=d1;at1=e/vec2(.090,.160);}}
  float eye=1.-smoothstep(-s,s,ey);vec2 fc=(still-vec2(-.038,-.47))/vec2(.60,.42);float face=(1.-smoothstep(.70,1.,length(fc)))*(1.-in1);
  c=ink((LT>.5?k*.16:k*.045)+k*.10*exp(-dot(fc-vec2(0,-.7),fc-vec2(0,-.7))*3.),face);c=over(c,ink(be,hol));c=over(ink(min(LT>.5?b:1.-exp(-1.45*b),1.),in1),c);
  vec3 ke=mix(vec3(1),mix(mesh(vec2(q.x,-.2)),vec3(1),.30),smoothstep(.15,-1.,at1.y));float gl1=(exp(-max(ey,0.)*30.)*.30+exp(-max(ey,0.)*9.)*.14)*(.5+.4*G+.7*L)*(1.-eye);c.rgb+=mix(ke,mesh(vec2(q.x,-.2)),.6)*gl1*(face+in1*.35);c=over(ink(ke,eye*(.80+.20*G)),c);c.rgb=min(c.rgb,vec3(max(c.a,0.)));
  c=over(c,ink(k,exp(-max(0.,-f)*8.)*(.04+.10*G+.26*L)*Q*(1.-smoothstep(.36,.5,length(p)))));
 }else if(S==13){ // pulse: five round bars, the sign of a voice everywhere; in silence five dots. Its sound goes out in rings
  float glow=0.,d=length(p);vec3 gs=vec3(0);for(int i=0;i<5;i++){float n=float(i)-2.,w=.047+.004*G,am=amp(n*.34),pr=1.-.17*abs(n),t=pr*(.012*(.5+.5*sin(T*1.6-n*.8))+.315*am*(.82+.18*sin(T*2.6+n*1.9)));vec2 q=p-vec2(n*.138,0);float cy=q.y-clamp(q.y,-t,t),sd=length(vec2(q.x,cy))-w;vec3 k=pal(.5+n*.21+.10*q.y+T*.015);
   if(sd<px*2.){float nx=q.x/w,ny=cy/w,z=sqrt(max(0.,1.-min(1.,nx*nx+ny*ny))),v=clamp(q.y/(t+w)*.5+.5,0.,1.),in1=1.-smoothstep(-px*.8,px*.8,sd),de=-sd/w,sat=.50+.50*G;vec3 kt=mix(pal(.5+n*.21+.13+T*.015),vec3(1),LT>.5?.30:.10),kb1=k*(LT>.5?.92:.16),b=mix(kb1,kt*(LT>.5?1.:.78),smoothstep(.0,1.,v)*(LT>.5?.80:1.));
    // a light within that follows the loudness, a mirrored lamp down the left side, a cap of light, a thin edge
    float core=exp(-nx*nx*3.5)*exp(-pow(q.y/(t+w*.8),2.)*1.6),lamp=exp(-pow((nx+.48)/.105,2.))*smoothstep(.0,.35,1.-abs(q.y)/(t+w*.62)),lamp2=exp(-pow((nx-.58)/.10,2.))*smoothstep(.0,.5,1.-abs(q.y)/(t+w*.5))*.30,cap=exp(-dot(vec2(nx+.10,(q.y-t)/w-.50),vec2(nx+.10,(q.y-t)/w-.50))*7.),edge1=exp(-max(de,0.)*11.)*(.35+.65*clamp(.5-.4*nx+.5*ny,0.,1.));
    b*=LT>.5?.70+.30*z:.42+.58*z;b+=(LT>.5?.10:.30)*k*core*(.25+.35*G+.9*am);b=mix(b,mix(k,vec3(1),.85),clamp(lamp*(LT>.5?.52:.62)+lamp2*.7+cap*(LT>.5?.42:.24)+edge1*(LT>.5?.42:.34),0.,.92));b=LT>.5?min(b,1.):b*sat;c=over(c,ink(b,in1));}
   float g=exp(-max(sd,0.)*17.)*(.10+.12*G+.5*am);gs+=k*g;glow+=g;}
  c=over(c,ink(gs/max(glow,1e-3),(1.-exp(-glow))*.62*(1.-smoothstep(.40,.5,d))));
  // the sound that goes out: thin rings, brighter where the voice is, and a soft disc of light behind it all
  float an=atan(p.y,p.x);for(int i=0;i<4;i++){float f=fract(T*.26+float(i)*.25),R1=.24+.25*f+.006*(amp(cos(an))-L)*sin(an*3.+T),g=abs(d-R1),br=.25+.75*pow(.5+.5*cos(an*2.),1.5);c=over(c,ink(mix(pal(.5+.42*cos(an)+f*.2),vec3(1),LT>.5?0.:.25),((1.-smoothstep(px*.35,px*1.5,g))*.75+exp(-g*85.)*.16)*br*smoothstep(0.,.22,f)*(1.-f)*(1.-f)*smoothstep(.02,.40,L)*1.25));}
  c=over(c,ink(mesh(p*1.8),(1.-smoothstep(.0,.47,d))*(.05+.07*G+.30*L)*Q));
 }else if(S==14){ // cloud: a calm sky in a circle; its clouds drift, and swell with the voice
  float r=.350+.045*L,a=atan(p.y,p.x);r+=(.001+.010*L)*wob(a,T*.9);float d=length(p)/r,m=1.-smoothstep(1.-2.2*px/r,1.,d);vec2 q=p/r,w=q*.95+vec2(T*.050,-T*.035);
  vec2 s1=vec2(vn(w*1.05+vec2(T*.13,3.)),vn(w*1.05+vec2(8.,-T*.11)));float n1=vn(w*.85+1.5*(s1-.5)+vec2(0,.35*L)),n2=.80*vn(w*1.10+1.9*(s1.yx-.5)+vec2(5.,T*.09))+.20*vn(w*2.7+2.2*(s1-.5)+vec2(T*.12,2.)),top=.5+.5*q.y;
  vec3 k1=pal(.10+.30*s1.x+T*.012),k2=pal(.62+.35*s1.y-T*.010),b=mix(k1*(LT>.5?.95:.78),k2,smoothstep(.12,.88,n1+.30*(top-.5)));
  float cl=smoothstep(.30,.80,n2+.22*(.5-top)+.10*L),li=smoothstep(.55,.95,n2+.12*(.5-top));b=mix(b,mix(b,vec3(1),.80),cl*(.62+.20*G));b=mix(b,vec3(1),li*(.30+.25*L));b*=LT>.5?1.:.62+.30*G+.14*L;b=mix(b,mix(k1,vec3(1),.35),.22*smoothstep(.72,1.,d));
  c=ink(min(b,1.),m);c=over(c,ink(mix(k1,k2,.5+.5*q.x/max(d,1.)),exp(-max(0.,d-1.)*6.5)*(.05+.13*G+.30*L)*Q*(1.-smoothstep(.40,.5,length(p)))));
 }else{ // glow: clear hills of light from end to end; where they lie on each other it grows white
  float at=low?P.y:abs(p.y),wt=0.,hot=0.;vec3 sum=vec3(0);for(int i=0;i<5;i++){float n=float(i),dr=mod(n,2.)<1.?1.:-1.,s=x*(5.2+n*1.35)*(low?wide:.6)-dr*T*(1.15+.13*n)+n*2.3,y=(low?.93:.46)*h*(.16+.84*pow(.5+.5*sin(s),1.9))*(1.-.09*n)+.008,so=px+.045*y,m=1.-smoothstep(y-so,y+px,at),g=clamp(at/max(y,1e-3),0.,1.),al=m*(.16+.42*g*g)+exp(-abs(at-y)/(px*1.1+.0035))*.50*smoothstep(.01,.06,y);
   vec3 k=pal(x*.42+.5+n*.23+T*.02);sum+=k*al;wt+=al;hot+=m*.2;}
  vec3 k=sum/max(wt,1e-3);float w1=smoothstep(.55,1.25,wt);c=ink(mix(k,vec3(1),LT>.5?0.:w1*.62),(1.-exp(-wt*1.7))*ends);c=over(c,ink(pal(x*.5+.5),exp(-at*30.)*(.14+.55*h)*ends));
 }
 if(low){
  // light lies along the whole edge under every drawing, so the round ones too flow into the message box; those have a ground of their own
  // The round one stands in front: its ground ends softly at its edge and never shows through it
  if(ball){float rb=S==4?.27+.02*L:S==5?.365+.03*L:S==9?.365+.015*L:S==11?.375+.018*L:S==13?.40:.33;c=over(c,ground(P,x,h,ends,px,W)*smoothstep(rb,rb+(S==13?.12:.07),length(p)));}
  if(S!=2)c=over(c,mist(x,P.y,(ball?.25:.42)*h,ball?.20:.22,ends));
  c*=ball?1.-smoothstep(1.,1.12,F.y/R.y):1.-smoothstep(.78,1.,F.y/R.y*mix(.82,1.,smoothstep(.2,.5,R.y/B)));
 }
 c*=mix(S==0?.92:ball?.78:S==8?.34:.5,1.,G);if(O.y>1.)c*=smoothstep(-O.y,0.,F.y);
 // The light that falls on the message box: the upper half of an ellipse, the box itself shows the lower half (ChatCallTop)
 if(B>1.){float x=(F.x-.5*R.x)/(.5*B),y=max(0.,F.y)/min(R.y*.6,B*.16),e=clamp(1.-length(vec2(x,y)),0.,1.);c=over(c,ink(pal(clamp(.5+(F.x-.5*R.x)/B,0.,1.)),E*e*e*(1.6-.6*e)));}
 if(LT>.5)c.rgb*=mix(1.,.86,c.a);
 // No words shine through the voice, however calm it is: under everything drawn, and under the whole of a round one, lies the colour of the chat. It ends softly
 if(low){float v=B<240.?0.:smoothstep(0.,.30,c.a);if(ball)v=max(v,1.-smoothstep(B<240.?.30:.45,B<240.?.50:.66,length(p)));c=over(c,ink(K,v*(O.y>1.?smoothstep(-O.y,0.,F.y):1.)));}
 c+=(hash(F+T)-.5)/255.*step(.002,c.a);o=clamp(c,0.,1.);
}
`;
