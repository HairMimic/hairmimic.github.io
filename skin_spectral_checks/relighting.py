import numpy as np, colour, pickle, json, warnings; warnings.filterwarnings('ignore')
from path_library import *; from skin import *; from fit_measured_skin import mua_layers, L
from colorimetry import *
W=np.arange(380,781,5)
SC=JACQ
SK=dict(very_light=.007,light=.022,medium=.05,tan=.10,brown=.19,dark=.35)
def skin(m,B=0.01,S=.7,beta=.74,kb=.55,D=.002,scat=SC,Bp=None,w=W):
    return L.R(musp(w,*scat),mua_layers(w,m,beta,B*0.6 if Bp is None else Bp,B,S,kb,D))
Rs={k:skin(m) for k,m in SK.items()}
ILL=['D65','A','LED-B3','LED-B5','LED-V1','LED-RGB1','FL11']
out={}
print('skin          L*    a*    b*   ITA   R550  R650')
for k,R in Rs.items():
    l=lab_from_R(R,'D65',W); ita=np.degrees(np.arctan2(l[0]-50,l[2])); print('%-11s %5.1f %5.1f %5.1f %6.1f %.3f %.3f'%(k,*l,ita,np.interp(550,W,R),np.interp(650,W,R)))
    out[k]=dict(lab=l.tolist(),ita=float(ita))
# --- (3) RGB renderer relighting error -------------------------------------------------
spaces={'sRGB/Rec.709':'sRGB','ACEScg (AP1)':'ACEScg','Rec.2020':'ITU-R BT.2020'}
print('\nRGB renderer: albedo from D65, times light RGB; dE2000 vs spectral, after von Kries adaptation to the light white')
res={}
for sn,cs in spaces.items():
    S=colour.RGB_COLOURSPACES[cs]; M=S.matrix_XYZ_to_RGB; Mi=np.linalg.inv(M)
    for ill in ILL[1:]:
        row=[]
        for k,R in Rs.items():
            alb=(M@XYZ(R,'D65',W))/(M@white('D65')); light=M@white(ill)
            xyz=Mi@(alb*light); row.append(float(dE(lab(xyz,ill),lab_from_R(R,ill,W))))
        res[(sn,ill)]=row
        print('%-14s %-9s'%(sn,ill),np.round(row,2))
# --- (2) spectra recovered from RGB (generic upsampling) -------------------------------
print('\nGeneric RGB->spectrum upsampling of the D65 skin colour, then relit spectrally; dE2000')
from colour.recovery import XYZ_to_sd_Jakob2019, RGB_to_sd_Smits1999, RGB_to_sd_Mallett2019, XYZ_to_sd_Otsu2018
up={}
D65w=colour.CCS_ILLUMINANTS['CIE 1931 2 Degree Standard Observer']['D65']
for nm in ('Jakob2019','Smits1999','Mallett2019','Otsu2018'):
    for k,R in Rs.items():
        xyz=XYZ(R,'D65',W); 
        rgb=colour.RGB_COLOURSPACES['sRGB'].matrix_XYZ_to_RGB@xyz
        try:
            if nm=='Jakob2019': sd=XYZ_to_sd_Jakob2019(xyz)
            elif nm=='Smits1999': sd=RGB_to_sd_Smits1999(np.clip(rgb,0,1))
            elif nm=='Mallett2019': sd=RGB_to_sd_Mallett2019(np.clip(rgb,0,1))
            else: sd=XYZ_to_sd_Otsu2018(xyz)
        except Exception as e: print(nm,k,'ERR',str(e)[:60]); continue
        r=np.interp(W,sd.wavelengths,sd.values); up[(nm,k)]=r
        print('%-11s %-10s D65 %.2f |'%(nm,k,dE(lab_from_R(r,'D65',W),lab_from_R(R,'D65',W))),' '.join('%s %.2f'%(i,dE(lab_from_R(r,i,W),lab_from_R(R,i,W))) for i in ILL[1:]),'| specRMSE %.3f'%np.sqrt(np.mean((r-R)[(W>=400)&(W<=700)]**2)))
pickle.dump((W,Rs,up,res,out),open('exp1.pkl','wb'))
# --- fits of measured skin: metric demo
print('\nFit quality on measured skin (CES15 light, CES18 darker)')
for c in (15,18):
    wl,y,r=np.load('fit%d.npy'%c); print(c,'RMSE %.4f'%np.sqrt(np.mean((y-r)**2)),{i:round(float(dE(lab_from_R(y,i,wl),lab_from_R(r,i,wl))),2) for i in ('D65','A','LED-B3','LED-RGB1')},'Lab D65',np.round(lab_from_R(y,'D65',wl),1))
