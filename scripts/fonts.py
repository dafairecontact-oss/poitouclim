"""FontTools 4.69.1 et Brotli 1.2.1, depuis web/. Préserve les fichiers fournis."""
from fontTools import subset
from pathlib import Path
src=Path('public/assets')
for file in ['serif.ttf','ital.ttf','400.woff2','600.woff2']:
    output=src/(file.split('.')[0]+'-fr.woff2')
    subset.main([str(src/file), '--flavor=woff2', '--output-file='+str(output), '--no-hinting',
                 '--unicodes=U+0020-007E,U+00A0-00FF,U+0152-0153,U+0178,U+0300-0303,U+0308,U+0327,U+2000-206F,U+20AC,U+2190-2199,U+2212,U+FEFF,U+FFFD'])
