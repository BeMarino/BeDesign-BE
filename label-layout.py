import sys,json,fitz,re

def content_rect(page, margin_mm=3):
    # Render only for detection; retain original PDF objects for output.
    scale=min(2.0, 2500/max(page.rect.width,page.rect.height))
    pix=page.get_pixmap(matrix=fitz.Matrix(scale,scale),colorspace=fitz.csGRAY,alpha=False)
    samples=pix.samples; left=pix.width; right=-1; top=pix.height; bottom=-1
    for y in range(pix.height):
        row=samples[y*pix.stride:y*pix.stride+pix.width]
        dark=[x for x,v in enumerate(row) if v<250]
        if dark:
            left=min(left,dark[0]); right=max(right,dark[-1]); top=min(top,y); bottom=y
    if right<0: return page.rect
    pad=margin_mm*72/25.4
    return fitz.Rect((left+pix.x)/scale-pad,(top+pix.y)/scale-pad,
                     (right+1+pix.x)/scale+pad,(bottom+1+pix.y)/scale+pad)&page.rect

def layout(spec, dest):
    out=fitz.open(); mm=72/25.4; w,h=210*mm,297*mm
    occupied={item['slot'] for item in spec['items']}
    wide_rows=set()
    for _ in range(max(occupied)//4+1): out.new_page(width=w,height=h)
    for item in spec['items']:
        slot=item['slot']; page=out[slot//4]; q=slot%4; m=spec['margin']*mm
        rect=fitz.Rect((q%2)*w/2+m,(q//2)*h/2+m,(q%2+1)*w/2-m,(q//2+1)*h/2-m)
        names=item.get('names',[])
        font=fitz.Font('helv'); size=9; leading=14; gap=3*mm
        def wrap(width):
            lines=[]
            for name in names:
                line=''
                for ch in name:
                    if line and font.text_length(line+ch,fontsize=size)>width-2:
                        lines.append(line.rstrip()); line=ch.lstrip()
                    else: line+=ch
                if line: lines.append(line)
            return lines
        def placement(area, clip):
            a=min(area.width/clip.width,area.height/clip.height)
            b=min(area.width/clip.height,area.height/clip.width)
            rotation=90 if spec['rotate'] and b>a else 0
            scale=b if rotation else a
            cw,ch=(clip.height,clip.width) if rotation else (clip.width,clip.height)
            return rotation,scale,cw*scale,ch*scale
        def write_names(area,lines):
            y=area.y0+size
            for line in lines:
                page.insert_text((area.x0,y),line,fontsize=size,fontname='helv'); y+=leading
        with fitz.open(item['path']) as src:
            if not src.is_pdf:
                pdf=fitz.open('pdf',src.convert_to_pdf()); src.close(); src=pdf
            if len(src)!=1: raise ValueError('Usare allegati di una sola pagina')
            p=src[0]
            # Normalize page rotation before measuring and embedding.
            if p.rotation:
                p.remove_rotation() if hasattr(p, 'remove_rotation') else p.set_rotation(0)
            clip=p.rect
            crop=item.get('crop',spec.get('crop',True))
            if crop:
                clip=content_rect(p,spec.get('cropMargin',3))
            rotation,scale,cw,ch=placement(rect,clip)
            target=rect
            marker=re.sub(r'[^a-z0-9]','',p.get_text().lower())
            poste='postedeliverybusiness' in marker or 'postedeliverybusiness' in re.sub(r'[^a-z0-9]','',item.get('sourceName','').lower())
            if poste and crop and (slot ^ 1) not in occupied:
                # The free column can supply width to grow the label vertically
                # without crossing the halfway cut or distorting any barcode.
                lines=wrap(rect.width)
                reservation=len(lines)*leading+3+gap if lines else 0
                visible_width,visible_height=(clip.height,clip.width) if rotation else (clip.width,clip.height)
                expanded_scale=min((w-2*m)/visible_width,(rect.height-reservation)/visible_height)
                if expanded_scale>scale:
                    width,height=visible_width*expanded_scale,visible_height*expanded_scale
                    left=rect.x1-width if q%2 else rect.x0
                    target=fitz.Rect(left,rect.y0,left+width,rect.y0+height)
                    page.show_pdf_page(target,src,0,clip=clip,rotate=rotation)
                    if target.x0<w/2<target.x1:
                        wide_rows.add((slot//4,q//2))
                    if lines:
                        write_names(fitz.Rect(rect.x0,target.y1+gap,rect.x1,rect.y1),lines)
                    continue
            if names:
                # Image-only carrier logos cannot be matched by text. A strongly
                # cropped page is a conservative geometric fallback.
                sparse=(0.08 < clip.get_area() / p.rect.get_area() < 0.45 and 0.65 < clip.width / clip.height < 1.6)
                reuse=poste or sparse
                lines=wrap(rect.width); height=len(lines)*leading+3
                if reuse and rect.height-ch>=height+gap:
                    target=fitz.Rect(rect.x0,rect.y0,rect.x1,rect.y0+ch)
                    write_names(fitz.Rect(rect.x0,target.y1+gap,rect.x1,rect.y1),lines)
                elif reuse and rect.width-cw>gap+30:
                    side=fitz.Rect(rect.x0+cw+gap,rect.y0,rect.x1,rect.y1)
                    side_lines=wrap(side.width)
                    if len(side_lines)*leading+3<=side.height:
                        target=fitz.Rect(rect.x0,rect.y0,rect.x0+cw,rect.y1)
                        write_names(side,side_lines)
                    else: reuse=False
                else: reuse=False
                if not reuse:
                    if height+gap>rect.height/3:
                        raise ValueError('Troppi nomi articolo per il quadrante')
                    target=fitz.Rect(rect.x0,rect.y0,rect.x1,rect.y1-height-gap)
                    write_names(fitz.Rect(rect.x0,target.y1+gap,rect.x1,rect.y1),lines)
                    rotation,scale,cw,ch=placement(target,clip)
            page.show_pdf_page(target,src,0,clip=clip,rotate=rotation)
    if spec['guides']:
        for index,p in enumerate(out):
            for row in (0,1):
                if (index,row) not in wide_rows:
                    p.draw_line((w/2,row*h/2),(w/2,(row+1)*h/2),color=(.7,.7,.7),width=.4)
            p.draw_line((0,h/2),(w,h/2),color=(.7,.7,.7),width=.4)
    out.save(dest)
if __name__=='__main__': layout(json.load(sys.stdin),sys.argv[1])
