#!/usr/bin/env python3
"""Copper Circuit. All oscillators, drum sounds, score and FX are synthesized locally."""
import math
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR=48000
BPM=163
BEAT=60/BPM
END=round(128*BEAT*SR)
TAU=2*np.pi
OUT=Path(__file__).parent
rng=np.random.default_rng(20261220163)
drums=np.zeros((END,2),dtype=np.float32)
bass=np.zeros_like(drums)
music=np.zeros_like(drums)
fx=np.zeros_like(drums)

def tm(sec): return np.arange(round(sec*SR))/SR
def fr(m): return 440*2**((m-69)/12)
def notephase(f,t): return TAU*f*t
def lp(x,f): return signal.sosfilt(signal.butter(2,min(f,22000),fs=SR,output='sos'),x)
def hp(x,f): return signal.sosfilt(signal.butter(2,f,btype='high',fs=SR,output='sos'),x)
def bp(x,l,h): return signal.sosfilt(signal.butter(2,[l,h],btype='band',fs=SR,output='sos'),x)
def ar(t,a,r): return np.minimum(1,t/a)*np.clip((t[-1]-t)/r,0,1)
def ev(beat): return round(beat*BEAT*SR)
def add(bus,s,beat,gain=1.,pan=0):
    if s.ndim==1:
        lr=math.pi*(np.clip(pan,-1,1)+1)/4
        s=s[:,None]*[math.cos(lr),math.sin(lr)]
    n=ev(beat)%END
    m=min(END-n,len(s))
    bus[n:n+m]+=gain*s[:m]
    if m<len(s): bus[:len(s)-m]+=gain*s[m:]

def kick():
    t=tm(.29)
    p=TAU*(47*t +(122*.023)*(1-np.exp(-t/.023)))
    click=bp(rng.normal(size=len(t)),1400,6800)*np.exp(-t/.004)
    s=np.sin(p)*np.exp(-t/.066)+.24*np.sin(2*p)*np.exp(-t/.023)+.30*click
    return np.tanh(s*1.35)*ar(t,.0013,.025)
def snare(kind):
    t=tm(.27)
    n=rng.normal(size=len(t))
    env=np.exp(-t/.042)*(.76+.24*np.cos(TAU*74*t))
    clap=sum(np.exp(-np.maximum(t-z,0)/.026)*(t>=z) for z in (.004,.012,.022))
    body=.48*np.sin(TAU*(176*t+2.55*(1-np.exp(-t/.033))))*np.exp(-t/.046)
    body+=.21*np.sin(TAU*(315*t+.72*(1-np.exp(-t/.021))))*np.exp(-t/.024)
    noise=bp(n,740,10600)*env*.83 + bp(n,1100,8300)*clap*.19
    return np.tanh((body+noise)*1.15)*ar(t,.001,.02)
def hat(op):
    t=tm(.20 if op else .075)
    n=rng.normal(size=len(t))
    metal=np.mean([np.sign(np.sin(TAU*f*t)) for f in (3103,4519,5431,6817,8677)],axis=0)
    env=np.exp(-t/(.060 if op else .017))
    return (hp(n*.62+metal*.65,6500))*env*ar(t,.001,.008)
def clap():
    t=tm(.24); n=bp(rng.normal(size=len(t)),1300,9500)
    a=sum(np.exp(-np.maximum(t-z,0)/.020)*(t>=z) for z in (0,.007,.015))
    return n*a*.52*ar(t,.001,.026)
def ride():
    t=tm(.62)
    n=hp(rng.normal(size=len(t)),6000)
    metal=np.sin(TAU*4313*t+.5*np.sin(TAU*3631*t))+np.sin(TAU*5177*t)
    return (.47*n+.26*metal)*np.exp(-t/.13)*ar(t,.004,.046)
def perc():
    t=tm(.13)
    p=TAU*(380*t+.92*(1-np.exp(-t/.013)))
    return (np.sin(p)+.20*np.sin(p*1.8))*.5*np.exp(-t/.025)*ar(t,.001,.025)

K=kick()
S=[snare(i) for i in range(7)]
C=[hat(False) for i in range(8)]
O=[hat(True) for i in range(6)]
CL=clap()
P=perc()
R=ride()

def hit_drum(s,b,g,p=0): add(drums,s,b,g,p)
kick_beats=[]
for b in range(32):
    off=4*b
    in_drop=16<=b<28
    breakdown=12<=b<16
    outro=b>=28
    main=[0,2.50] if b%2==0 else [0,2.25]
    if b%4==3: main=[0,1.75,2.50,3.75]
    if in_drop and b%2==0: main=[0,.75,2.50]
    if in_drop and b%4==1: main=[0,2.25,2.75]
    if b in [12,13]: main=[0] if b==12 else []
    if b in [14]: main=[0,2.5]
    if b==15: main=[0,2.5,3.5]
    if outro: main=[0,2.5] if b<31 else [0,2.50]
    for i,k in enumerate(main):
        v=.92 if k==0 else .79 if k>=2 else .72
        if breakdown: v*=.74
        hit_drum(K,off+k,v)
        kick_beats.append(off+k)
    sb=[1,3]
    if b in [12,13]: sb=[3] if b==12 else [2]
    for i,k in enumerate(sb):
        v=.67 if not breakdown else .44
        hit_drum(S[(b*3+i)%len(S)],off+k+.006,v)
        if in_drop or b in (7,11,15,31): hit_drum(CL,off+k+.018,v*.27,(-1)**i*.5)
    ghosts=[1.75] if b%2 else [.75,3.76]
    if b in (7,11,15,23,27,31): ghosts.extend([3.25,3.50])
    for i,k in enumerate(ghosts):
        v=.115+.03*(i%3)
        hit_drum(S[(b+i+2)%len(S)],off+k + (i*3%5)*.003,v,(-1)**i*.16)
    for i in range(16):
        if breakdown and i%2: continue
        if i%4==2:
            hit_drum(O[(b+i)%len(O)],off+i/4+.018, (.18 if not breakdown else .12),.37 if i%8==2 else -.35)
        elif i%2==0 or (b+i)%3:
            delta=.022 if i%2 else -.004
            vel=([.16,.045,.089,.056][i%4])*(1.1 if in_drop else .85)*(.9+.20*rng.random())
            hit_drum(C[(b+i)%len(C)],off+i/4+delta,vel,(-1)**(i//2)*(.15+.40*rng.random()))
    if b>=16 and b%4!=3:
        for i,k in enumerate((.5,1.5,2.5,3.5)): hit_drum(R,off+k,.055 if i%2 else .079,-.34)
    if b%2==0: hit_drum(P,off+2.75,.115,-.28)
    if b%4==3: hit_drum(P,off+3.625,.14,.27)

# Harmonic progression: Fm9 - Dbmaj7 - Abadd9 - Ebsus4. Positions recur with variation.
chords=[(29,[53,56,60,63,67]), (37,[53,56,60,61,65]), (32,[56,60,63,68,70]), (39,[53,58,63,65,68])]
def bass_note(m,beats,bright):
    l=beats*BEAT
    t=tm(l+.045)
    f=fr(m)
    e=ar(t,.011,.04)*(.92+.08*np.cos(TAU*t*4))
    phase=notephase(f,t)
    sub=.70*np.sin(phase)+.23*np.sin(2*phase)
    h=np.arange(1,17)
    lane=[]
    for d,sw in [(-.008,-1),(.008,1)]:
        q=notephase(2*f*(1+d),t)+.19*np.sin(TAU*t*(2.5+.13*sw))
        saw=sum((-1)**(k+1)*np.sin(k*q+.07*k*sw)/k for k in h)
        f1=lp(saw,450+bright*195); f2=bp(saw,600,1700)
        lane.append((.70*sub+.31*f1+.065*f2)*e)
    return np.tanh(np.stack(lane,axis=1)*1.22)
def pad(tones,dur,brighter):
    t=tm(dur*BEAT+.63); stack=[]
    for j in range(2):
        voice=np.zeros_like(t)
        for k,m in enumerate(tones):
            vib=.08*np.sin(TAU*t*(.24+k*.073)+k*2.9)
            p=notephase(fr(m)*(1+(-.0016 if j==0 else +.0019)),t)+vib+k*.56
            voice+=.43*np.sin(p)+(.14+.02*brighter)*np.sin(2*p+.4)+.04*np.sin(3*p)
        stack.append(voice/len(tones))
    g=np.minimum(1,t/.35)*np.clip((t[-1]-t)/.62,0,1)
    g*=.82+.18*np.sin(TAU*t*.44)**2
    return np.stack(stack,axis=1)*g[:,None]
def pluck(m,length,lead=True):
    t=tm(length*BEAT+.25)
    p=notephase(fr(m),t)+.055*np.sin(TAU*t*4.3)
    if lead:
        tone=.70*np.sin(p+.86*np.exp(-t/.058)*np.sin(2*p))+.19*np.sin(2*p+.32)*np.exp(-t/.24)
        tone+=.17*np.sin(p*1.0018+.28)+.08*np.sin(3.003*p)*np.exp(-t/.14)
        env=np.exp(-t/.23)*ar(t,.014,.15)
    else:
        tone=.68*np.sin(p+1.6*np.exp(-t/.12)*np.sin(3.002*p))+.27*np.sin(2*p)*np.exp(-t/.15)
        env=np.exp(-t/.145)*ar(t,.009,.15)
    return np.tanh(tone*1.14)*env
def lead_at(m,beat,d=.34,g=.23,p=-.04,lead=True):
    a=pluck(m,d,lead)
    add(music,a,beat,g,p)
    for delay,atten,pan in [(.75,.22,.52),(1.5,.12,-.49),(2.25,.06,.33)]:
        add(music,lp(a,2850),beat+delay,g*atten,pan)
def noise_rise(beat,length,gain):
    t=tm(length*BEAT)
    p=t/max(t)
    w=rng.normal(size=len(t))
    blend=(bp(w,800,4000)*(1-p)+bp(w,2000,11000)*p)*(np.sin(p*np.pi/2)**2)*(np.minimum(1,(1-p)/.025))
    add(fx,blend,beat,gain,.12)
def wash(b,g):
    t=tm(1.38); p=t/t[-1]
    n=bp(rng.normal(size=len(t)),1200,13500)*np.exp(-t/.38)*ar(t,.009,.10)
    r=bp(rng.normal(size=len(t)),1500,12500)*np.exp(-t/.30)*ar(t,.012,.10)
    add(fx,np.column_stack([n,r]),b,g)

for b in range(0,32,2):
    root,tones=chords[(b//2)%4]
    chord_gain=.17 if 12<=b<16 else .13 if b<4 or b>=28 else .12
    add(music,pad(tones,8,16<=b<28),b*4,chord_gain)
for b in range(32):
    root,tones=chords[(b//2)%4]
    ax=4*b
    if 12<=b<14:
        add(bass,bass_note(root,1.5,0),ax,.24)
    else:
        bright=1 if 16<=b<28 else .36
        if b%2==0:
            seq=[(0,1.48,0),(1.75,.62,0),(2.50,1.19,0)]
            if 16<=b<28: seq=[(0,.68,0),(.75,.65,0),(1.5,.66,12),(2.50,1.10,0),(3.75,.20,7)]
        else:
            seq=[(0,.97,0),(1.25,.75,0),(2.25,.61,7),(3.0,.55,0),(3.75,.22,7)]
            if b%4==3: seq=[(0,1.32,0),(1.75,.6,12),(2.5,.65,0),(3.25,.41,7),(3.75,.21,0)]
        if b in (15,31): seq=seq[:3]
        for j,(k,d,v) in enumerate(seq):
            gain=(.48 if b>=16 and b<28 else .40)*(1 if j==0 else .92)
            add(bass,bass_note(root+v,d,bright),ax+k,gain)
    if b%2==0 and not (b==12 or b==14):
        for j,k in enumerate((.50,1.50,2.75,3.25)):
            lead_at(tones[(j+b//2)%len(tones)]+12,ax+k,.24,.080,(-1)**j*.43,False)

# Copper motif, an intentionally repeating eight-bar call/response, transposed only
# where arrangement calls for a brighter answer. It is not a stock arpeggio loop.
phrases={
 0: [(0,72,.72),(.75,75,.38),(1.5,77,.61),(2.5,72,.44),(3.25,68,.44)],
 1: [(.25,70,.41),(1,72,.78),(2.5,75,.39),(3.25,72,.60)],
 2: [(0,72,.72),(.75,75,.38),(1.5,77,.61),(2.5,84,.42),(3.25,80,.51)],
 3: [(0,77,.63),(.75,75,.53),(1.5,72,.54),(2.5,68,.59),(3.25,70,.52)],
 4: [(0,75,.76),(.75,72,.43),(1.5,68,.71),(2.5,70,.44),(3.25,72,.42)],
 5: [(.25,75,.36),(1,77,.60),(2.5,82,.61),(3.25,80,.52)],
 6: [(0,77,.73),(.75,75,.44),(1.5,72,.74),(2.5,70,.54),(3.25,67,.53)],
 7: [(0,70,.70),(1.5,72,.74),(2.75,75,.45),(3.50,76,.33)]
}
for b in range(32):
    ax=4*b
    if b<4:
        v=.15 if b<2 else .19
        chosen=[e for i,e in enumerate(phrases[b%8]) if i%2==0]
    elif 12<=b<16:
        v=.22 if b<15 else .15
        chosen=[e for i,e in enumerate(phrases[(b-4)%8]) if i in (0,len(phrases[(b-4)%8])-1)]
    elif b>=28:
        v=.18
        chosen=[e for i,e in enumerate(phrases[b%8]) if i%2==0]
    else:
        v=.24 if b>=16 else .21
        chosen=phrases[b%8]
    for j,(k,m,d) in enumerate(chosen):
        lead_at(m,ax+k,d,v*(1 if j==0 else .89),.06)
        if 16<=b<28 and j in [0,2]:
            lead_at(m-12,ax+k,d,.076,-.26,False)
            lead_at(m+12,ax+k+.02,d*.76,.043,.29,False)
for b,l,g in [(3.1,.9,.13),(10.75,1.25,.16),(14.6,1.4,.21),(23.1,.9,.12),(30.75,1.25,.15)]:
    noise_rise(b*4,l*4,g)
for b,g in [(0,.12),(16,.24),(24,.11),(28,.10)]:
    wash(b*4,g)

# Kick sidechain, circular tails inclusive of the exact 32-bar boundary.
duck=np.ones(END,dtype=np.float32)
t=tm(.16)
shape=1-.63*np.exp(-t/.061)*np.minimum(1,t/.004)
for b in kick_beats:
    ix=(ev(b)+np.arange(len(shape)))%END
    duck[ix]=np.minimum(duck[ix],shape)
x=drums+bass*duck[:,None]+music*(.48+.52*duck[:,None])+fx
# Remove only DC/very low rumble and soften mix peaks, no hard fades between loops.
x=np.column_stack([hp(np.r_[x[-256:,i],x[:,i]],30)[256:] for i in range(2)])
x=np.tanh(x*1.14)*.92
# Align the end sample to the beginning via a 2.67ms smooth offset. This
# removes a boundary step without silencing either side or adding padding.
correction=(x[0]-x[-1])[None,:]
window=(0.5-0.5*np.cos(np.linspace(0,np.pi,128)))[:,None]
x[-128:]+=window*correction
wavfile.write(OUT/'rift-premaster.wav',SR,x.astype(np.float32))
print(f"Copper Circuit, {END} samples, {END/SR:.9f} seconds, {BPM} BPM, premaster peak {20*np.log10(abs(x).max()):.2f} dBFS")
