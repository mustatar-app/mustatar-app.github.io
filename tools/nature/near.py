# the old tree beside the lake: it frames the place, and its leaves move
from leafy import *
q='-q' in sys.argv; s=fresh(); B=(-.36,.03,.27,.17); camera(*B,px=900 if q else 2400,z=0); the_tree(True,q)
passes('near',spp=12 if q else 72,albspp=8 if q else 64,which=('alb','aux','sky','front','back','side')); preview('near','/tmp/near.png')
