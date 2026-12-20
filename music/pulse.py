#!/usr/bin/env python3
"""Glass Harbour, an original loop for Null Orbit; no imported audio."""
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR=44100; BPM=142; BEAT=60/BPM; N=round(128*BEAT*SR)
rng=np.random.default_rng(411902); TAU=2*np.pi
tloop=np.arange(N)/SR
def lane(): return np.zeros((N,2),dtype=np.float64)
drums,bass,keys,lead,detail=(lane() for _ in range(5))
duck=np.ones(N,dtype=np.float64)
def time(s): return np.arange(max(1,round(s*SR)))/SR
def midi(n): return 440*2**((n-69)/12)
def sat(x,d=1):return np.tanh(x*d)/np.tanh(d)
def lp(x,f,order=2): return signal.sosfilt(signal.butter(order,f,fs=SR,output='sos'),x,axis=0)
def hp(x,f,order=2): return signal.sosfilt(signal.butter(order,f,'highpass',fs=SR,output='sos'),x,axis=0)
def bp(x,l,h): return signal.sosfilt(signal.butter(2,[l,h],'bandpass',fs=SR,output='sos'),x,axis=0)
def env(t,atk,release):
    rise=np.sin(np.clip(t/atk,0,1)*np.pi/2)**2
    tail=np.clip((t[-1]-t)/release,0,1)
    return rise*tail**1.5
def place(dest,when,arr,level=1,pan=0):
    idx=round(when*SR)%N
    if arr.ndim==1: arr=np.column_stack((arr*np.sqrt((1-pan)/2),arr*np.sqrt((1+pan)/2)))
    arr=level*arr; a=min(N-idx,len(arr))
    dest[idx:idx+a]+=arr[:a]
    if a<len(arr):dest[:len(arr)-a]+=arr[a:]
def beatpos(bar,beat):return (bar*4+beat)*BEAT
def build_drums():
    t=time(.34); f=49+107*np.exp(-t*40)+19*np.exp(-t*145); ph=np.cumsum(f)*TAU/SR
    kick=sat((np.sin(ph)-.14*np.sin(ph*2))*1.6,1.35)*np.exp(-t*9.3)*env(t,.0018,.06)
    kick+=bp(rng.standard_normal(len(t)),1400,4980)*.11*np.exp(-t*90)*env(t,.002,.04)
    t=time(.29); n=rng.standard_normal(len(t)); bursts=(.43*np.exp(-abs(t-.010)*215)+.6*np.exp(-abs(t-.028)*183)+.19*np.exp(-abs(t-.045)*133))
    clap=(bp(n,750,6400)*(bursts+.22*np.exp(-t*17))+.23*np.sin(TAU*(188*t-1.2*(1-np.exp(-21*t))))*np.exp(-t*34))*env(t,.005,.085)
    t=time(.18); n=rng.standard_normal(len(t)); steel=np.sin(t*TAU*4241)*np.sin(t*TAU*6291)*.27+np.sin(t*TAU*7817)*.11
    hat=(bp(n,5300,10300)*.71+steel)*np.exp(-t*24)*env(t,.006,.040)
    t=time(.115); rim=(np.sin(TAU*(540*t-1.4*np.exp(-43*t)))+.35*np.sin(TAU*733*t))*np.exp(-t*65)*env(t,.004,.03)
    return kick,clap,hat,rim
kick,clap,hat,rim=build_drums()
def bd(when,v):
    place(drums,when,kick,v)
    u=time(.36); curve=1-(1-np.exp(-u/.006))*np.exp(-u/.091)*v/.80
    idx=(round(when*SR)+np.arange(len(u)))%N
    duck[idx]=np.minimum(duck[idx],curve)
def synth_bass(when,n,beats,vel):
    t=time(beats*BEAT+.10); f=midi(n); p=TAU*f*t
    body=.86*np.sin(p)+.21*np.sin(p*2)+.13*np.sin(p*3+.07*np.sin(TAU*4*t))
    head=lp(.17*np.sin(p*4)+.097*np.sin(p*5)+.055*np.sin(p*7),490)
    out=sat(body+head,1.37)*env(t,.014,.10)*(.77+.23*np.exp(-t*7))
    place(bass,when,out,vel)
def poly(when,n,beats,vel,brightness=1,pan=0):
    t=time(beats*BEAT+.36); f=midi(n); out=[]
    for ear in (-1,1):
        p=TAU*f*t+ear*.032*np.sin(TAU*.29*t)+.028*np.sin(TAU*.48*t)
        p2=TAU*f*2**((ear*7+1)/1200)*t+ear*.28
        # Dark analog saw by additive synthesis, separate drifting folded fundamental.
        wave=(.70*np.sin(p)+.21*np.sin(2*p)+.14*np.sin(3*p)+.063*np.sin(5*p)
              +.37*np.sin(p2)+.12*np.sin(p2*2)-.078*np.sin(p2*4))
        wave=lp(sat(wave,1.23),990+brightness*610)
        stereo=np.sqrt((1+ear*pan)/2)
        out.append(stereo*wave*env(t,.115,.36)*(.52+.48*(1-np.exp(-t*1.9))))
    place(keys,when,np.column_stack(out),vel)
def pluck(when,n,beats,vel,pan=0,air=1,secondary=False):
    t=time(beats*BEAT+.17); f=midi(n); p=TAU*f*t
    # Elastic muted synth in an electric-piano register, not a squarewave beep.
    fm=.18*np.exp(-t*7)*np.sin(p*2.013)
    wave=.82*np.sin(p+fm)+.15*np.sin(p*2+.09*np.sin(p*.98))
    wave+=.16*np.exp(-t*9.5)*np.sin(p*3.008)+.052*np.exp(-t*16)*np.sin(p*4.021)
    if not secondary:wave+=.18*np.sin(p*2**(5.5/1200)+.07*np.sin(TAU*1.3*t))
    wave=lp(wave,1650+520*air)
    out=sat(wave,.83)*env(t,.018 if secondary else .022,.17)*(.5+.5*np.exp(-t*2.1))
    place(detail if secondary else lead,when,out,vel,pan)
def noise_swell(when,beats,level):
    t=time(beats*BEAT); noise=bp(rng.standard_normal(len(t)),370,4300)
    shape=np.sin(np.pi*t/max(t[-1],1e-3))**1.8
    place(detail,when,noise*shape,level,-.25)

# Four-chord journeys, with a second suite during the breakdown.
F=(42,(57,61,64,68)); D=(38,(57,61,64,66)); A=(45,(57,59,61,64))
E=(40,(56,59,64,66)); B=(47,(57,61,62,66)); C=(37,(53,59,61,68))
harmony=[F,D,A,E,F,D,A,E,F,D,A,E,F,D,A,C,B,D,A,E,B,D,A,C,F,D,A,E,F,D,A,C]
# Beat, pitch, duration and velocity. Lead phrases recur with longer breath and moved downbeats.
P=[(.50,73,.51,.90),(1.45,76,.49,.79),(2.03,78,1.08,1.0),(3.50,76,.33,.68)]
Q=[(.18,78,.75,.73),(1.25,76,.40,.77),(2.46,73,1.04,.90)]
R=[(.60,73,.49,.84),(1.52,76,.40,.82),(2.20,81,1.10,1.0)]
S=[(.22,80,.72,.92),(1.22,76,.42,.84),(2.72,71,.76,.76)]
U=[(.52,83,.90,.86),(2.10,81,.50,.84),(2.88,78,.95,.97)]
V=[(.22,76,.66,.82),(1.74,73,.55,.92),(3.22,76,.52,.76)]
W=[(.24,73,.75,.82),(1.50,80,.58,.9),(2.55,83,.85,1)]
M=[(.28,66,.85,.85),(1.48,69,.65,.76),(2.86,73,.80,.88)]
L=[(.06,74,1.40,.75),(2.54,69,.86,.75)]
K=[(.55,71,.64,.76),(1.75,68,.49,.68),(2.75,73,.94,.88)]
phrases=[P,Q,R,S,P,Q,R,S,P,Q,U,S,P,V,U,W,M,L,[(1.45,69,1.9,.85)],S,M,Q,U,W,P,Q,U,S,P,V,R,K]
for bar,(root,chord) in enumerate(harmony):
    drop=bar in range(16,20); rebuild=bar in range(20,24); full=bar in range(12,16) or bar in range(24,28)
    ending=bar in range(29,32); big=bar in (0,4,8,12,16,20,24,28)
    if drop:
        kbeats=[0,2] if bar in (16,19) else [0]
    elif ending:kbeats=[0,1,2] if bar==31 else [0,1,2,3]
    else:kbeats=[0,1,2,3]
    for b in kbeats:bd(beatpos(bar,b),(.61 if drop else .745)*(1 if b==0 else .92))
    if not drop:
        for b in [1.01,3.015]:
            place(drums,beatpos(bar,b),clap,.36 if full else .30,-.10)
        if full or rebuild:
            for j,b in enumerate((.5,.75,1.5,2.50,2.75,3.5)):
                if ending and b>2.6:continue
                place(drums,beatpos(bar,b),hat,.24 if j%3!=1 else .126,(-1)**j*.39)
        elif bar%2==1 or bar>3:
            for j,b in enumerate((.5,1.5,2.5,3.5)):place(drums,beatpos(bar,b),hat,.17,(-1)**j*.27)
        if full:place(drums,beatpos(bar,1.77),rim,.19,.30)
        if bar%4==3:
            place(drums,beatpos(bar,3.72),clap,.16,-.3)
    elif bar==19:
        place(drums,beatpos(bar,3.25),clap,.18,-.34)
        noise_swell(beatpos(bar,1.5),2.48,.15)
    for k,n in enumerate(chord):
        vel=(.082 if drop else .102)*(.95 if k==0 else .89)
        direction=(-.38,-.16,.19,.4)[k]
        poly(beatpos(bar,.03*k),n,3.7 if not drop else 4.13,vel,.60 if drop else 1.28 if full else .94,direction)
        if big and bar in (4,12,24):
            poly(beatpos(bar,1.46+k*.017),n+12,1.88,.033,.81,direction)
    bpat=[(.49,0,.37),(.77,0,.17),(1.5,0,.24),(1.76,12,.17),(2.45,0,.46),(3.49,0,.32),(3.78,7,.17)]
    if drop:bpat=[(.54,0,1.18),(2.5,0,1.0)] if bar%2==0 else [(1.48,0,1.17)]
    if bar<4:bpat=[(.49,0,.40),(1.49,0,.40),(2.49,0,.40),(3.49,0,.40)]
    if ending:bpat=bpat[:4] if bar==31 else bpat
    for j,(b,semi,ln) in enumerate(bpat):
        if semi==12 and not full: continue
        synth_bass(beatpos(bar,b),root+semi,ln,(.40 if full else .33 if not drop else .25)*(.81 if j%3==1 else 1))
    for j,(b,n,ln,v) in enumerate(phrases[bar]):
        pluck(beatpos(bar,b),n,ln,v*(.178 if full else .168 if not drop else .138),.16 if j%2 else -.05,1.2 if full else .63)
        if full and j%2==0:pluck(beatpos(bar,b+.014),n-12,ln*.85,v*.085,-.24,.8,True)
    if full or rebuild:
        counter=[(1.75,chord[-1]+12,.35),(3.25,chord[-2]+12,.30)] if bar%2==0 else [(2.29,chord[1]+12,.42)]
        for b,n,l in counter:pluck(beatpos(bar,b),n,l,.061,-.27 if bar%2==0 else .33,.84,True)
    if bar in (7,11,15,23,27,31):noise_swell(beatpos(bar,3.07),.90,.097 if bar!=31 else .067)

# Circular feedback taps and diffuse room carry the very same tail at either wrap.
# np.roll operates on the whole score: no hidden final-sample reset or fake long fade.
def room(x):
    tapsL=[(.071,.064),(.158,.059),(.235,.055),(.313,.036),(.47,.025),(.62,.018),(.75,.010)]
    tapsR=[(.083,.068),(.173,.061),(.219,.048),(.353,.035),(.51,.024),(.651,.014),(.79,.009)]
    w=hp(lp(x,3150),290)
    out=np.zeros_like(w)
    mid=w.mean(axis=1)
    for ear,taps in enumerate((tapsL,tapsR)):
        for t,g in taps:out[:,ear]+=np.roll(mid,round(t*SR))*g
    return out
def tempo_echo(x):
    w=lp(hp(x,260),3400); out=np.zeros_like(w)
    for ear,beat in [(0,.75),(1,1.00)]:
        out[:,ear]+=np.roll(w[:,1-ear],round(beat*BEAT*SR))*.25
        out[:,ear]+=np.roll(w[:,ear],round((beat+.75)*BEAT*SR))*.12
        out[:,ear]+=np.roll(w[:,1-ear],round((beat+1.75)*BEAT*SR))*.055
    return out
mix=drums+hp(bass,33)*(1-(1-duck)*.78)[:,None]
mix+=(keys+room(keys)*1.25)*(1-(1-duck)*.42)[:,None]
mix+=(lead+tempo_echo(lead)+room(lead)*.67)*(1-(1-duck)*.24)[:,None]
mix+=detail+tempo_echo(detail)*.7+room(detail)
# A six-millisecond raised-cosine splice under the opening kick keeps
# the compressed edge click-free; echoes and reverb wrap the full 32 bars.
j=round(.006*SR)
r=np.sin(np.linspace(0,np.pi/2,j))**2
mix[:j]*=r[:,None]
mix[-j:]*=r[::-1,None]
mix=np.tanh(mix*1.05)*.89
print("frames",N,"seconds",N/SR,"peak",np.max(abs(mix)),"seam sample delta",np.max(abs(mix[0]-mix[-1])))
wavfile.write(Path(__file__).with_name('pulse-pre.wav'),SR,mix.astype(np.float32))
