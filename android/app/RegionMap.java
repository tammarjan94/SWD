package pk.tmd.weather;
import android.view.*;
import android.content.Context;
import android.graphics.*;
import org.json.*;

final class RegionMap extends View {
 final JSONArray book;final int base,month,area;final Regional.Select select;
 final Region[] hit=new Region[5];
 final Paint ink=new Paint(Paint.ANTI_ALIAS_FLAG);
 final int[] colors={0xffefb278,0xffa6cabe,0xff76b4de};
 RegionMap(Context c,JSONArray arr,int p,int m,int a,Regional.Select action){
  super(c);book=arr;base=p;month=m;area=a;select=action;setClickable(true);
  setContentDescription("Rainfall map. Select an area from the list below.");
 }
 float x(JSONArray p){return (float)p.optDouble(0)*.86f;}
 float y(JSONArray p){return -(float)p.optDouble(1);}
 protected void onDraw(Canvas c){
  float w=getWidth(),h=getHeight(),d=getResources().getDisplayMetrics().density;
  Path[] shapes=new Path[5];RectF bounds=new RectF();
  for(int i=0;i<5;i++){
   Path path=shapes[i]=new Path();JSONArray m=book.optJSONObject(base+1+i).optJSONArray("map");
   for(int j=0;j<m.length();j++){
    JSONArray ring=m.optJSONArray(j);
    for(int k=0;k<ring.length();k++){JSONArray p=ring.optJSONArray(k);if(k==0)path.moveTo(x(p),y(p));else path.lineTo(x(p),y(p));}
    path.close();
   }
   RectF box=new RectF();path.computeBounds(box,true);bounds.union(box);
  }
  Matrix mt=new Matrix();mt.setRectToRect(bounds,new RectF(4,4,w-4,h-4),Matrix.ScaleToFit.CENTER);
  int selected=area-base-1;
  for(int i=0;i<5;i++){
   Path path=shapes[i];path.transform(mt);
   hit[i]=new Region();hit[i].setPath(path,new Region(0,0,(int)w,(int)h));
   int k=((Regional)getContext()).item(base+1+i,month).optInt("k");
   ink.setStyle(Paint.Style.FILL);ink.setColor(colors[k]);c.drawPath(path,ink);
   ink.setStyle(Paint.Style.STROKE);ink.setStrokeWidth(1.1f*d);ink.setColor(Color.WHITE);c.drawPath(path,ink);
  }
  if(selected>=0){ink.setColor(Regional.NAVY);ink.setStrokeWidth(1.7f*d);c.drawPath(shapes[selected],ink);}
  ink.setStyle(Paint.Style.FILL);ink.setTypeface(Typeface.DEFAULT_BOLD);ink.setTextSize(11*d);ink.setTextAlign(Paint.Align.CENTER);ink.setColor(Regional.NAVY);
  for(int i=0;i<5;i++){
   JSONArray p=book.optJSONObject(base+1+i).optJSONArray("centre");float[] pt={x(p),y(p)};mt.mapPoints(pt);c.drawText(""+(i+1),pt[0],pt[1]+3*d,ink);
  }
 }
 int id=-1;
 public boolean onTouchEvent(MotionEvent e){
  if(e.getAction()==MotionEvent.ACTION_UP)for(int i=0;i<5;i++)if(hit[i]!=null&&hit[i].contains((int)e.getX(),(int)e.getY())){id=i;return performClick();}
  return true;
 }
 public boolean performClick(){super.performClick();if(id>=0)select.set(base+1+id);return true;}
}
