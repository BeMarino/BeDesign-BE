import unittest, tempfile, pathlib, importlib.util, fitz
spec=importlib.util.spec_from_file_location('layout',pathlib.Path(__file__).parents[1]/'label-layout.py'); mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
class LayoutTest(unittest.TestCase):
 def test_quadrants(self):
  with tempfile.TemporaryDirectory() as d:
   src=pathlib.Path(d)/'source.pdf'; out=pathlib.Path(d)/'out.pdf'
   with fitz.open() as doc:
    p=doc.new_page(width=595,height=842);p.draw_rect(fitz.Rect(280,40,590,320),color=(0,0,0));p.insert_text((300,100),'TEST LABEL');doc.save(src)
   original=src.read_bytes()
   with fitz.open(src) as doc:
    r=mod.content_rect(doc[0],3);self.assertAlmostEqual(r.x0,271,delta=2);self.assertAlmostEqual(r.y0,31,delta=2);self.assertLess(r.height,310)
   for slot in range(5):
    mod.layout(dict(items=[dict(path=str(src),slot=slot)],margin=5,crop=True,cropMargin=3,rotate=True,guides=False),out)
    with fitz.open(out) as doc:
     self.assertEqual(len(doc),slot//4+1);p=doc[slot//4];self.assertIn('TEST LABEL',p.get_text());r=mod.content_rect(p,0);q=slot%4;self.assertGreaterEqual(r.x0,(q%2)*p.rect.width/2);self.assertGreaterEqual(r.y0,(q//2)*p.rect.height/2);self.assertLessEqual(r.x1,(q%2+1)*p.rect.width/2);self.assertLessEqual(r.y1,(q//2+1)*p.rect.height/2)
   self.assertEqual(src.read_bytes(),original)
 def test_names(self):
  with tempfile.TemporaryDirectory() as d:
   src=pathlib.Path(d)/'source.pdf'; out=pathlib.Path(d)/'out.pdf'
   with fitz.open() as doc:
    p=doc.new_page();p.insert_text((40,50),'CARRIER');doc.save(src)
   mod.layout(dict(items=[dict(path=str(src),slot=3,names=['Vaso Monstera','Wall art'])],margin=5,crop=True,rotate=True,guides=False),out)
   with fitz.open(out) as doc:
    p=doc[0]; a=p.search_for('Vaso Monstera')[0]; b=p.search_for('Wall art')[0]; c=p.search_for('CARRIER')[0]
    self.assertGreater(a.y0,c.y1);self.assertGreater(b.y0,a.y1);self.assertGreater(a.x0,p.rect.width/2);self.assertLess(b.y1,p.rect.height)
 def test_reuse_space(self):
  with tempfile.TemporaryDirectory() as d:
   src=pathlib.Path(d)/'source.pdf'; out=pathlib.Path(d)/'out.pdf'
   with fitz.open() as doc:
    p=doc.new_page(width=595,height=842);p.draw_rect(fitz.Rect(280,40,590,320));p.insert_text((300,100),'PosteDeliveryBusiness');doc.save(src)
   sizes=[]
   for names in [[],['Vaso Monstera','Wall art']]:
    mod.layout(dict(items=[dict(path=str(src),slot=0,names=names),dict(path=str(src),slot=1)],margin=5,crop=True,rotate=True,guides=False),out)
    with fitz.open(out) as doc:
     p=doc[0];r=p.search_for('PosteDeliveryBusiness')[0];sizes.append((r.width,r.height))
     if names:
      self.assertGreater(p.search_for(names[0])[0].y0,r.y1)
   self.assertAlmostEqual(sizes[0][0],sizes[1][0],places=2)
   self.assertAlmostEqual(sizes[0][1],sizes[1][1],places=2)
 def test_poste_grows_only_into_unoccupied_adjacent_quadrant(self):
  with tempfile.TemporaryDirectory() as d:
   src=pathlib.Path(d)/'source.pdf'; out=pathlib.Path(d)/'output.pdf'
   with fitz.open() as doc:
    p=doc.new_page(width=595,height=842)
    p.draw_rect(fitz.Rect(280,40,570,350),color=(0,0,0))
    p.insert_text((300,100),'PosteDeliveryBusiness')
    doc.save(src)
   def measure(slot,neighbor):
    items=[dict(path=str(src),slot=slot,names=['Riepilogo ordine'])]
    if neighbor:items.append(dict(path=str(src),slot=slot^1))
    mod.layout(dict(items=items,margin=5,crop=True,rotate=True,guides=True),out)
    with fitz.open(out) as doc:
     page=doc[0]; summary=page.search_for('Riepilogo ordine')[0]
     glyph=next(r for r in page.search_for('PosteDeliveryBusiness') if
       not neighbor or (r.x0>=page.rect.width/2)==bool(slot%2))
     self.assertLess(glyph.y1,summary.y0)
     self.assertLess(summary.y1,page.rect.height/2)
     if not neighbor:
      center=page.rect.width/2
      for drawing in page.get_drawings():
       if drawing['color'] and all(abs(component-.7)<.001 for component in drawing['color']):
        r=drawing['rect']
        self.assertFalse(abs(r.x0-center)<.01 and abs(r.x1-center)<.01 and r.y0<page.rect.height/2-.01)

     return glyph.width,glyph.height,summary.y0
   for slot in (0,1):
    expanded=measure(slot,False); original=measure(slot,True)
    self.assertGreater(expanded[0],original[0])
    self.assertGreater(expanded[2],original[2])
    self.assertAlmostEqual(expanded[0]/expanded[1],original[0]/original[1],places=2)
 def test_blank(self):
  with fitz.open() as doc:
   p=doc.new_page();self.assertEqual(mod.content_rect(p),p.rect)
if __name__=='__main__':unittest.main()
