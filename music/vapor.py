#!/usr/bin/env python3
"""Sunset Mall — original offline score and mix for NULL ORBIT."""
import argparse
import pathlib
import tempfile
import subprocess
import json
import re
import numpy as np
from scipy import io, signal

SR = 44100
BPM = 96
BEAT = 60 / BPM
SECONDS = 80
N = SR * SECONDS
TAU = np.pi * 2
rng = np.random.default_rng(20261222)
out = np.zeros((N, 2), dtype=np.float32)
room = np.zeros_like(out)
tone = np.zeros_like(out)
low = np.zeros_like(out)
drums = np.zeros_like(out)

def hz(n): return 440 * 2 ** ((n - 69) / 12)
def frames(s): return round(s * SR)
def clock(s): return np.arange(frames(s), dtype=np.float32) / SR
def cosfade(x): return .5 - .5 * np.cos(np.pi * np.clip(x, 0, 1))
def env(t, a, r):
    return cosfade(t/a) * cosfade((len(t)/SR-t)/r)
def lp(x, cutoff):
    return signal.sosfilt(signal.butter(2, cutoff, fs=SR, output='sos'), x).astype(np.float32)
def band(x, lo, hi):
    return signal.sosfilt(signal.butter(2, (lo, hi), 'bandpass', fs=SR, output='sos'), x).astype(np.float32)
def pan(x, pos=0.):
    return np.stack((x * np.sqrt((1-pos)*.5), x * np.sqrt((1+pos)*.5)), axis=1)
def add(bus, time, x, gain=1., pos=0.):
    if x.ndim == 1: x = pan(x, pos)
    x = x.astype(np.float32) * gain
    start = frames(time) % N
    end = min(N, start+len(x))
    bus[start:end] += x[:end-start]
    if end-start < len(x): bus[:len(x)-(end-start)] += x[end-start:]
def place(bus, beat, x, gain=1., pos=0., jitter=0., wet=0.):
    at = beat*BEAT + (rng.uniform(-jitter,jitter) if jitter else 0)
    add(bus,at,x,gain,pos)
    if wet: add(room,at,x,gain*wet,pos*.65)

def ep(note, duration, vel):
    # Detuned tone bar / tine pair. A quiet keybed knock and metallic
    # attack decay independently of the fundamental.
    t = clock(duration)
    p = TAU*hz(note)*(t + .00019*np.sin(TAU*2.08*t))
    f = np.sin(p + (1.55*vel*np.exp(-t*3.1)+.09)*np.sin(p*1.999))
    f += .19*np.sin(2.003*p + .32*np.sin(p*.502))*np.exp(-t*2.25)
    f += .067*np.sin(6.83*p)*np.exp(-t*16.)
    f += .035*band(rng.standard_normal(len(t)),900,3600)*np.exp(-t*70.)
    return lp(f*env(t,.011,.26)*np.exp(-t*.68), 5400)

def pads(note, duration):
    t = clock(duration); f = hz(note)
    p = TAU*f*(t + .00021*np.sin(TAU*.43*t))
    mono = sum(a*np.sin(p*k) for k,a in [(1,.78),(2,.34),(3,.13),(4,.065)])
    left = mono + .24*np.sin(p*.9968+.8)
    right = mono + .24*np.sin(p*1.0031+1.6)
    return np.stack([lp(left,1300),lp(right,1470)],axis=1)*env(t,.42,.49)[:,None]

def bass(note, duration, slap=0.):
    t=clock(duration)
    p=TAU*hz(note)*t + .10*np.exp(-t*12)*np.sin(TAU*12*t)
    b=.87*np.sin(p)+.36*np.sin(2*p)+.14*np.sin(3*p)*np.exp(-t*4)+.065*np.sin(5.01*p)*np.exp(-t*15)
    n=band(rng.standard_normal(len(t)),350,1900)*.035*np.exp(-t*53)
    return lp((np.tanh(b*1.13) + n*(1+slap))*env(t,.013,.105)*np.exp(-t*.82),1400)

def lead(note, duration, vib, kind='bell'):
    t=clock(duration)
    p=TAU*hz(note)*t + vib*cosfade(t/.22)*np.sin(TAU*5.2*t) + .015*np.sin(TAU*.75*t)
    if kind=='flute':
        y=.9*np.sin(p)+.20*np.sin(2*p+.14*np.sin(p))+ .035*np.sin(p*3) + .026*band(rng.standard_normal(len(t)),650,4100)
        return lp(y*env(t,.079,.25)*np.exp(-t*1.6),4000)
    y=.74*np.sin(p+.9*np.exp(-t*3)*np.sin(2.001*p)) + .29*np.sin(p*2.005+.16*np.sin(p*3))*np.exp(-t*4.8)
    y+=.095*np.sin(p*4.044)*np.exp(-t*12)
    return lp(y*env(t,.012,.27)*np.exp(-t*1.65),4200)

def kick():
    t=clock(.38)
    p=TAU*(51*t+(85/28)*(1-np.exp(-28*t)))
    felt=band(rng.standard_normal(len(t)),880,5200)*np.exp(-t*147)
    return env(t,.004,.045)*np.tanh(1.13*(np.sin(p)*np.exp(-t*13)+.17*felt))
def snare(sidestick=False):
    t=clock(.32)
    noise=band(rng.standard_normal(len(t)),700,6900)
    clap=.78*np.exp(-t*22)+.20*np.exp(-((t-.012)/.0048)**2)+.22*np.exp(-((t-.026)/.0043)**2)
    if sidestick: clap*= np.exp(-t*7)
    body=(.43*np.sin(TAU*(176*t+2.6*(1-np.exp(-t*16))))+.18*np.sin(TAU*330*t))*np.exp(-t*(39 if sidestick else 23))
    return env(t,.004,.04)*(noise*clap*.67 + body*.76)
def hat(open_hat=False):
    d=.24 if open_hat else .14
    t=clock(d)
    f=band(rng.standard_normal(len(t)),4500,10300)
    f+=.11*np.sin(TAU*7161*t)+.06*np.sin(TAU*5132*t)*np.sin(TAU*89*t)
    return env(t,.003,.035)*f*np.exp(-t*(20 if open_hat else 54))
def perc():
    t=clock(.17)
    f=.26*np.sin(TAU*(760*t+.72*(1-np.exp(-t*36)))) + .14*np.sin(TAU*2091*t) + .33*band(rng.standard_normal(len(t)),1600,5400)
    return f*env(t,.005,.041)*np.exp(-t*40)

# Original voice-led A-major / C-sharp-minor score. Voicings leave space
# for a bass guitar-style register; slash chords change the gait.
CHORDS={
    'A': (33,[56,59,61,64,69]),       # Amaj9
    'C': (37,[56,59,63,64,68]),       # C#m9
    'F': (30,[54,57,61,64,68]),       # F#m9
    'B': (35,[57,61,63,68,71]),       # B13
    'E': (40,[56,59,63,66,71]),     # Emaj9
    'G': (32,[54,59,63,68,71]),       # G#m7
    'H': (32,[56,59,60,66,73]),       # G#7#9
    'S': (35,[54,57,61,64,68]),       # B13sus
    'D': (38,[54,57,61,64,69]),       # Dmaj9
}
bars = list('ACFBACFS' 'CEFBAGFH' 'AECFAHSB' 'ACFBEDFS')

# Phrases as (beat, semitones, note length in beats), one line per bar.
# Swung offbeats and space are written rather than randomly generated.
motifs=[
 [],[], [(2.54,76,.58),(3.10,73,.74)], [(0.56,71,.47),(1.54,68,.79)],
 [(0,73,.73),(1.19,76,.42),(1.76,78,.75),(2.99,76,.73)],
 [(0.60,75,.43),(1.13,71,.79),(2.69,68,.77),(3.58,71,.35)],
 [(0.13,69,.85),(1.62,73,.45),(2.22,76,.87)],
 [(0.61,78,.42),(1.18,80,.79),(2.80,76,.64)],
 [(0,76,1.22),(1.72,80,.53),(3.08,83,.51)],
 [(0.16,82,.42),(0.80,78,.40),(1.68,76,1.09),(3.12,71,.69)],
 [(0.02,73,.44),(0.59,76,.70),(2.34,81,1.07)],
 [(0.61,80,1.07),(2.30,76,.52),(3.20,75,.58)],
 [(0.10,73,.61),(1.65,76,.53),(2.29,78,.34),(2.75,76,.58)],
 [(0.05,71,.64),(1.22,75,1.02),(3.03,78,.63)],
 [(0.05,76,.72),(1.79,73,.54),(2.47,69,1.20)],
 [(0.73,68,.63),(1.76,72,.80),(3.09,75,.51)],
 [],
 [(0.55,83,1.24),(2.39,78,.95)],
 [(0.39,80,.92),(2.55,75,1.07)],
 [(1.48,76,.61),(2.51,73,1.15)],
 [(0.16,73,1.17),(2.55,76,.71)],
 [(0.18,84,.46),(0.87,83,.80),(2.46,78,1.16)],
 [(0.67,76,.75),(1.82,73,.57),(2.55,71,1.07)],
 [(1.65,71,.66),(2.55,76,.54),(3.18,78,.61)],
 [(0,73,.60),(1.20,76,.44),(1.77,78,.60),(2.73,83,.64),(3.53,81,.50)],
 [(0.12,80,.54),(0.87,76,.53),(1.60,75,.98),(3.50,76,.38)],
 [(0.12,78,.54),(1.40,81,.66),(2.43,76,.43),(3.13,73,.58)],
 [(0.65,75,.77),(1.71,80,.53),(2.55,78,.44),(3.30,71,.60)],
 [(0.08,76,.90),(1.75,78,.50),(2.54,83,.89)],
 [(0.18,81,.91),(1.69,76,.59),(2.82,73,.77)],
 [(0.04,69,.91),(1.27,73,.49),(2.61,76,.61),(3.45,69,.30)],
 [(0.26,68,.83),(1.90,73,.64),(2.85,71,.58)],
]
assert len(bars)==len(motifs)==32
for i,ch in enumerate(bars):
    base=i*4
    root,voices=CHORDS[ch]
    sections=i//8

    # Rhodes patterns vary by section and answer the lead at turnarounds.
    stabs=[
        [(0.03,2.50,.65),(2.72,1.19,.40)] if i<4 else [(0.04,1.21,.70),(1.67,.88,.36),(2.75,1.24,.49)],
        [(0.03,1.78,.74),(2.20,.74,.34),(3.15,.85,.39)],
        [(0.07,3.54,.56),(3.35,.90,.30)],
        [(0.05,1.40,.77),(1.64,.52,.33),(2.25,1.44,.55)]
    ][sections]
    if i in (7,15,23,31): stabs=stabs[:-1] + [(2.75,1.12,.53)]
    for j,(at,length,power) in enumerate(stabs):
        notes=voices if j==0 else voices[1:]
        for k,n in enumerate(notes):
            # Voice-by-voice key timing and stereo placement.
            v=power*(.90+rng.random()*.25)
            place(tone,base+at+k*.013,ep(n,length*BEAT+.19,v),v*.111,[-.48,-.17,.16,.46,.31][k],.006,.41)
            # Tiny stereo reflections around the top tine, different to a pad.
            if k>=2 and j==0:
                add(room, (base+at)*BEAT+.051+k*.006, ep(n,length*BEAT+.15,v),v*.028,.6 if k%2 else -.55)

    for k,n in enumerate(voices[1:]):
        if i in (0,1) and k==0: continue
        place(tone,base+.10+k*.045,pads(n-12 if k==0 else n,2.38),(.016 if sections==2 else .010)*[.9,1,1.01,1.08][k],[-.44,.23,.48,-.12][k],0,.25)

    # Real-feeling bass line: lead into the next root instead of retriggering it.
    next_root=CHORDS[bars[(i+1)%32]][0]
    pickup=next_root + (2 if next_root<root else -1)
    if sections==2 and i<20:
        bass_notes=[(.04,1.51,root,.73),(2.64,.76,root+12,.51)]
    elif i<3:
        bass_notes=[(.06,1.59,root,.78),(2.07,1.38,root,.70)]
    else:
        bass_notes=[(.05,1.22,root,.88),(1.56,.54,root+12,.71),(2.28,.72,root,.75),(3.20,.30,root+7,.49),(3.67,.31,pickup,.60)]
    for at,len_,n,amp in bass_notes: place(low,base+at,bass(n,len_*BEAT+.07,.2),amp*.25,0,.005)

    # Drum-machine skeleton with hand-placed microtiming/ghost notes and fills.
    if sections==2 and i<20:
        for at,amp in [(0,.68),(2.53,.39)]: place(drums,base+at,kick(),.28*amp,jitter=.005)
        place(drums,base+3.03,snare(True),.16,-.08,.005,.32)
        hseq=[(.54,.42),(1.63,.32),(2.54,.41),(3.59,.48)]
    else:
        kick_pats=[[(0,.95),(1.67,.53),(2.63,.82)],[(0,.90),(2.05,.86),(2.81,.50)],
                   [(0,.94),(1.55,.59),(2.51,.85),(3.73,.42)],[(0,.96),(2.09,.75),(3.24,.51)]]
        for at,amp in kick_pats[i%4]: place(drums,base+at,kick(),.39*amp,jitter=.004)
        for at,amp in [(1.025,.87),(3.028,.94)]:
            if i<2 and at<2: continue
            place(drums,base+at,snare(i<4),.22*amp,-.08,.009,.40)
        place(drums,base+2.75,snare(True),.064,.16,.009,.28)
        hseq=[(0.01,.50),(.56,.78),(1.01,.40),(1.59,.68),(2.02,.52),(2.56,.76),(3.04,.47),(3.63,.65)]
    for j,(at,amp) in enumerate(hseq):
        opened=(j==5 and i%2==1) or (i in (7,15,23,31) and j==len(hseq)-1)
        place(drums,base+at,hat(opened),.116*amp,.33 if j%2 else .13,.008,.16)
    if i>=4:
        for j,(at,amp) in enumerate([(1.80,.48),(2.84,.37)] if i%2 else [(.81,.50),(3.56,.44)]):
            place(drums,base+at,perc(),.14*amp,-.31 if j==0 else .44,.009,.37)
    if i in (7,15,23,31):
        for j,at in enumerate([3.19,3.42,3.78]):
            place(drums,base+at,snare(True),.034+j*.029,(j-1)*.25,.006,.28)

    for j,(at,n,beats) in enumerate(motifs[i]):
        v=(.81 + .16*np.cos(j*2.31+i*.45))
        f=lead(n,beats*BEAT+.27,.075 if i<16 else .13,'flute' if sections==2 else 'bell')
        place(tone,base+at,f,.150*v, .06 if sections!=2 else -.13, .004,.56)
        for dl, amp, pos in [(.75,.214,-.55),(1.5,.11,.63),(2.25,.044,-.69)]:
            add(tone,(base+at+dl)*BEAT,lp(f,2350),amp*.150*v,pos)
        if i in (9,12,24,28,30) and j==0:
            place(tone,base+at+.043,lead(n-12,beats*BEAT+.21,.068,'flute'),.041*v,-.44,.008,.41)

# Circular room convolution carries the previous bar's tail across the seam.
# Soft decorrelated taps mimic a short studio chamber, not a stereo doubler.
ir_t=clock(1.42)
for ch in range(2):
    filtered=band(rng.standard_normal(len(ir_t)),360+ch*78,3400+ch*280)*np.exp(-ir_t*4.6)
    impulse=filtered*(.0065*(1-np.exp(-ir_t*65)))
    for k in range(9):
        idx=frames(.014+k*.012+ch*.005+rng.uniform(.001,.010))
        impulse[idx]+=(.071*np.exp(-k*.33))*(-1 if k%2 else 1)
    y=signal.fftconvolve(room[:,ch]*.75+room[:,1-ch]*.25,impulse)
    out[:,ch]+=y[:N]
    out[:len(y)-N,ch]+=y[N:]

# Periodic tape drift on Rhodes/pads/lead, phase-aligned on the loop boundary.
t=clock(SECONDS)
warp = t*SR + 8.0*np.sin(TAU*5*t/SECONDS) + 1.8*np.sin(TAU*200*t/SECONDS+.75)
x=np.arange(N)
for c in range(2):
    tape=np.interp(warp,x,tone[:,c],period=N).astype(np.float32)
    tape=lp(np.concatenate((tape[-4096:],tape)),7300)[4096:]
    out[:,c] += tape + low[:,c] + drums[:,c]
# A quiet, spectrally gentle texture. Circular interpolation avoids surface
# noise discontinuities and does not rely on snippets of any recording.
noise = band(rng.standard_normal(N),970,6300)
noise *= .0014
out[:,0]+=noise
out[:,1]+=.76*np.roll(noise,17) + .19*noise
out=np.tanh(out*1.15)/np.float32(1.15)
out-=out.mean(axis=0,dtype=np.float64).astype(np.float32)

def loudness(file):
    r=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',str(file),'-af','loudnorm=print_format=json','-f','null','-'],
                     capture_output=True,text=True,check=True)
    return json.loads(re.search(r'\{[^{}]+\}',r.stderr,re.S).group())

def main():
    arg=argparse.ArgumentParser()
    arg.add_argument('destination', type=pathlib.Path)
    arg.add_argument('--wav',type=pathlib.Path)
    a=arg.parse_args()
    with tempfile.TemporaryDirectory() as td:
        raw = pathlib.Path(td)/'raw.wav'
        io.wavfile.write(raw, SR, out)
        measure=loudness(raw)
        gain=min(-15.5-float(measure['input_i']), -1.6-float(measure['input_tp']))
        final=a.wav or (pathlib.Path(td)/'master.wav')
        io.wavfile.write(final,SR,(out*10**(gain/20)).astype(np.float32))
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(final),
                        '-c:a','aac','-b:a','144k','-movflags','+faststart',
                        '-metadata','title=Sunset Mall','-metadata','artist=ZXC // NULL ORBIT',
                        str(a.destination)],check=True)
        print(json.dumps({'pre':measure,'gain_db':gain,'aac':loudness(a.destination)},indent=2))
if __name__=='__main__': main()
