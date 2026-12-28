package pk.tmd.weather;

import android.app.*;
import android.os.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.*;
import android.net.Uri;
import android.text.*;
import android.view.*;
import android.widget.*;
import org.json.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;

public class Regional extends Activity {
  static final int INK=0xff143749, DIM=0xff495f6c, SEA=0xff036965, NAVY=0xff102e3d, BG=0xffeef4f4, MINT=0xffa9ebd6, PALE=0xffdcefeb, WHITE=0xffffffff;
  static final int[] FILL={0xfffce8ce,0xffe2ece8,0xffd9ecfc}, HUE={0xff904619,0xff3f5d54,0xff135c8c};
  static final String[] LABEL={"Below","Near","Above"}, REF={"GPCC","CHIRPS","GPCP"}, PROV={"Sindh","Punjab","KPK","Balochistan"}, PERIOD=Archive.PERIOD;
  static final String[] ROUTES={"December · monthly outlook","Previous month · NMME","December · period totals","Archive · model groups","Archive · NMME","Archive · May for Jun–Sep","Archive · Dec for Jun–Aug","Archive · Dec monthly"};
  static final String[] YEARS={"All available years","2025–26","2021–24","2026","2025","2024","2023","2022","2021","2020","2019"};
  static final String[] SEASONS={"WD · Winter","Pre-monsoon","Monsoon","Post-monsoon"};
  static final String[] ABBR={"Year","Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"};
  static final String[] TARGET={"Calendar year","January","February","March","April","May","June","July","August","September","October","November","December","Jan–Feb · WD","Mar–May · Pre-monsoon","Jun–Sep · Monsoon","Oct–Nov · Post-monsoon"};
  static final int[][] MONTHS={{1,2,12},{3,4,5},{6,7,8,9},{10,11}};
  JSONObject[] revision;
  int revisedMonth,requestMonth=1;
  boolean live,busy;
  final ExecutorService io=Executors.newSingleThreadExecutor();
  LinearLayout base,body,tabs; ScrollView scroll;
  JSONArray book;
  int screen,area,period,route,ref,range,scope,level,limit=10,month; boolean misses;
  String pending;
  ArrayList<Archive.Row> cases;
  static String fmt(String f,Object... args){return String.format(Locale.US,f,args);}
  static String signed(double x){return fmt("%+.1f",x);}
  static String pct(double x){return fmt("%.1f%%",100*x);}
  int dp(float n){return (int)(n*getResources().getDisplayMetrics().density+.5f);}
  LinearLayout.LayoutParams lp(int w,int h){return new LinearLayout.LayoutParams(w,h);}
  GradientDrawable bg(int c,float r){
    GradientDrawable g=new GradientDrawable();g.setColor(c);g.setCornerRadius(dp(r));return g;
  }
  LinearLayout box(LinearLayout into,boolean horizontal){
    LinearLayout l=new LinearLayout(this);
    l.setOrientation(horizontal?LinearLayout.HORIZONTAL:LinearLayout.VERTICAL);
    if(horizontal)l.setGravity(Gravity.CENTER_VERTICAL);
    if(into!=null)into.addView(l,lp(-1,-2));
    return l;
  }
  void pad(View v,int x,int y){v.setPadding(dp(x),dp(y),dp(x),dp(y));}
  void gap(LinearLayout l,int n){l.addView(new Space(this),lp(-1,dp(n)));}
  void grow(View v){v.setLayoutParams(new LinearLayout.LayoutParams(0,-2,1));}
  TextView tx(LinearLayout l,String str,int sz,int c,boolean bold){
    TextView t=new TextView(this);t.setText(str);t.setTextSize(sz);t.setTextColor(c);t.setIncludeFontPadding(false);
    t.setTypeface(Typeface.create("sans-serif",bold?Typeface.BOLD:Typeface.NORMAL));t.setLineSpacing(dp(1.5f),1);
    t.setGravity(Gravity.START|Gravity.CENTER_VERTICAL);
    l.addView(t,lp(l.getOrientation()==LinearLayout.HORIZONTAL?-2:-1,-2));
    return t;
  }
  TextView action(LinearLayout l,String v,int fg,int color,View.OnClickListener click){
    TextView t=tx(l,v,14,fg,true);t.setBackground(bg(color,9));pad(t,10,9);t.setGravity(Gravity.CENTER);
    t.setMinHeight(dp(44));t.setFocusable(true);t.setOnClickListener(click);return t;
  }
  LinearLayout tile(int color){
    LinearLayout t=box(body,false);t.setBackground(bg(color,16));pad(t,15,15);gap(body,12);return t;
  }
  void title(LinearLayout l,String title){tx(l,title,18,INK,true);gap(l,8);}
  void para(LinearLayout l,String line){tx(l,line,14,INK,false);gap(l,8);}
  void note(LinearLayout l,String line){tx(l,line,12,DIM,false);}
  void divider(LinearLayout l){gap(l,6);View v=new View(this);v.setBackgroundColor(0xffdce7e7);l.addView(v,lp(-1,dp(1)));gap(l,6);}
  void kv(LinearLayout l,String key,String val){
    LinearLayout row=box(l,true);pad(row,0,4);grow(tx(row,key,13,DIM,false));tx(row,val,13,INK,true);
  }
  interface Select {void set(int n);}
  void pick(String title,String[] labels,int current,Select change){
    new AlertDialog.Builder(this,android.R.style.Theme_Material_Light_Dialog_Alert).setTitle(title)
       .setSingleChoiceItems(labels,current,(d,n)->{d.dismiss();change.set(n);limit=10;show();})
       .setNegativeButton("Cancel",null).show();
  }
  void selector(LinearLayout l,String label,String[] labels,int now,Select change){
    TextView b=action(l,labels[now]+"   ▾",INK,BG,v->pick(label,labels,now,change));b.setGravity(Gravity.CENTER_VERTICAL|Gravity.START);
    b.setContentDescription(label+", "+labels[now]);gap(l,6);
  }
  void toast(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
  String name(int i){return book.optJSONObject(i).optString("name");}
  JSONObject item(int i,int m){
    if(live&&revision!=null&&m==revisedMonth)return revision[i];
    return book.optJSONObject(i).optJSONArray("periods").optJSONObject(m);
  }
  public void onCreate(Bundle state){
    super.onCreate(state);
    getWindow().setStatusBarColor(NAVY);getWindow().setNavigationBarColor(NAVY);
    base=box(null,false);base.setBackgroundColor(BG);setContentView(base);
    LinearLayout top=box(base,true);top.setBackgroundColor(NAVY);pad(top,15,7);
    month=-1;
    if(this instanceof Main){
      grow(tx(top,"TMD",20,WHITE,true));
      action(top,"Weather",WHITE,SEA,v->((Main)this).startForecast("now"));
      top.addView(new Space(this),lp(dp(8),1));
      action(top,"Seasonal",NAVY,MINT,v->((Main)this).startForecast("points"));
    }else{
      action(top,"‹  TMD",WHITE,NAVY,v->finish());
      grow(tx(top,"  Seasonal",16,MINT,true));
      action(top,"Seasonal",NAVY,MINT,v->{setResult(RESULT_OK);finish();});
    }
    tabs=box(base,true);tabs.setBackgroundColor(NAVY);pad(tabs,10,6);
    scroll=new ScrollView(this);scroll.setFillViewport(true);base.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
    body=box(null,false);pad(body,13,13);scroll.addView(body,new ScrollView.LayoutParams(-1,-2));
    SharedPreferences prefs=getSharedPreferences("regional",0);
    area=Math.min(23,Math.max(0,prefs.getInt("area",0)));
    if(state!=null){
      int[] a=state.getIntArray("settings");
      if(a!=null){screen=a[0];area=a[1];period=a[2];route=a[3];ref=a[4];range=a[5];scope=a[6];level=a[7];month=a[8];misses=a[9]!=0;limit=a[10];}
      pending=state.getString("pending");requestMonth=state.getInt("requestMonth",1);live=state.getBoolean("live");
    }
    tx(body,"2027 rainfall outlook",22,INK,true);gap(body,9);note(body,"Opening offline outlook…");
    final int saved=prefs.getInt("last",0);
    io.execute(()->{
      try{
        final JSONArray z=new JSONArray(new String(readAsset("annual.json"),"UTF-8"));
        if(z.length()!=24)throw new IOException();
        final JSONObject[] restored=restore(z,saved);
        runOnUiThread(()->{if(active()){book=z;revision=restored;revisedMonth=saved;live=live&&revision!=null;show();}});
        final ArrayList<Archive.Row> all=Archive.read(getAssets().open("cases.tsv"));
        runOnUiThread(()->{if(active()){cases=all;if(screen==1)show();}});
      }catch(Exception e){runOnUiThread(()->{if(active()){note(body,"Unable to open the local archive. Please reinstall the verified update.");}});}
    });
  }
  boolean active(){return !isFinishing()&&!isDestroyed();}
  byte[] readAsset(String key)throws IOException{
    try(InputStream is=getAssets().open(key);ByteArrayOutputStream out=new ByteArrayOutputStream()){
      byte[] buf=new byte[8192];for(int n;(n=is.read(buf))!=-1;)out.write(buf,0,n);return out.toByteArray();
    }
  }
  void show(){
    if(book==null)return;
    tabs.removeAllViews();body.removeAllViews();String[] names={"Outlook","Backtest","Updates"};
    for(int j=0;j<3;j++){
      final int k=j;TextView b=action(tabs,names[k],screen==k?NAVY:WHITE,screen==k?MINT:NAVY,v->{screen=k;show();});
      grow(b);b.setSelected(screen==k);
    }
    if(screen==0)outlook();else if(screen==1)archive();else tools();
    note(body,"TMD 2.9.6    /    Regional rainfall archive\nWFP Pakistan via HDX · CC BY 3.0 IGO · Custom zones. Regional totals cannot identify local flooding.");
    gap(body,14);scroll.scrollTo(0,0);
  }
  void chooseArea(int n){
    area=n;getSharedPreferences("regional",0).edit().putInt("area",area).apply();show();
  }
  void outlook(){
    final int pid=area/6*6;
    LinearLayout prov=box(body,true);
    for(int k=0;k<4;k++){
      final int j=k;TextView b=action(prov,PROV[j],j==pid/6?WHITE:INK,j==pid/6?SEA:BG,v->chooseArea(j*6));
      pad(b,1,7);b.setTextSize(13);grow(b);
      if(j==3)b.setLayoutParams(new LinearLayout.LayoutParams(0,-2,1.47f));
    }
    gap(body,9);
    String[] names=new String[6];for(int i=0;i<6;i++)names[i]=name(pid+i);
    selector(body,"Select region",names,area-pid,j->chooseArea(pid+j));
    LinearLayout row=null;
    for(int j=0;j<4;j++){
      if(j%2==0)row=box(body,true);
      final int j0=j;boolean sel=period>0&&Archive.season(period)==j;
      TextView b=action(row,SEASONS[j],sel?WHITE:SEA,sel?SEA:PALE,v->select(13+j0));grow(b);pad(b,2,8);
    }
    gap(body,7);
    LinearLayout lev=box(body,true);
    action(lev,"Full year",period==0?WHITE:SEA,period==0?SEA:WHITE,v->select(0));
    grow(action(lev,TARGET[period]+"   ▾",NAVY,WHITE,v->pick("Forecast period · 2027",TARGET,period,this::select)));
    gap(body,9);
    JSONObject region=book.optJSONObject(area),f=item(area,period);int k=f.optInt("k");
    boolean updated=revision!=null&&period==revisedMonth;
    LinearLayout hero=tile(NAVY);
    tx(hero,"2027    /    "+TARGET[period].toUpperCase(Locale.US),12,MINT,true);gap(hero,6);
    tx(hero,name(area),18,WHITE,true);gap(hero,9);
    TextView call=tx(hero,LABEL[k]+" normal",24,HUE[k],true);pad(call,10,7);call.setBackground(bg(FILL[k],10));
    gap(hero,10);tx(hero,f.optString("source")+"   ·   "+f.optString("issue"),13,WHITE,true);
    gap(hero,4);tx(hero,f.optString("data")+"   /   "+f.optString("strength"),12,MINT,false);
    gap(hero,12);LinearLayout weights=box(hero,true);JSONArray w=f.optJSONArray("p");
    for(int j=0;j<3;j++){
      TextView b=tx(weights,LABEL[j]+"\n"+pct(w.optDouble(j)),14,j==k?MINT:WHITE,j==k);
      grow(b);b.setGravity(Gravity.CENTER);
    }
    gap(hero,6);tx(hero,"Category weights · See Backtest for historical results.",12,WHITE,false);
    if(updated){gap(hero,9);action(hero,live?"View original issue":"View monthly update",NAVY,MINT,v->{live=!live;show();});}
    if(period>0&&Archive.season(period)==0){
      gap(hero,7);tx(hero,"Western disturbances · January and February share one total. December 2027 is shown separately.",12,MINT,false);
    }
    LinearLayout months=tile(WHITE);
    int season=period==0?-1:Archive.season(period);
    title(months,season<0?"January–December":SEASONS[season]);
    int[] targets=season<0?new int[]{1,2,3,4,5,6,7,8,9,10,11,12}:MONTHS[season];
    for(int n=0;n<targets.length;n++){
      final int m=targets[n];if(n%3==0){if(n>0)gap(months,4);row=box(months,true);}
      int a=item(area,m).optInt("k");
      TextView t=action(row,ABBR[m]+(live&&revisedMonth==m?"*":"")+"\n"+LABEL[a],m==period?WHITE:HUE[a],m==period?NAVY:FILL[a],v->select(m));grow(t);pad(t,1,7);
      if(n%3!=2)row.addView(new Space(this),lp(dp(4),1));
    }
    if(season>=0){gap(months,7);action(months,"Total · "+TARGET[13+season],SEA,PALE,v->select(13+season));}
    if(live&&revision!=null){gap(months,6);note(months,"* Previous-month update. The original period totals remain fixed.");}
    LinearLayout why=tile(WHITE);
    title(why,"Rainfall assessment");
    para(why,f.optString("brief")+f.optString("qualifier"));
    tx(why,"WHAT TO WATCH",12,SEA,true);gap(why,5);para(why,f.optString("watch"));
    action(why,"Climate drivers & model evidence",SEA,PALE,v->factors(f));
    LinearLayout mm=tile(WHITE);title(mm,"Rainfall reference");
    kv(mm,"Weighted estimate",fmt("%.1f mm",f.optDouble("mm")));
    kv(mm,"Historical mean",fmt("%.1f mm",f.optDouble("normal")));
    kv(mm,"Near-normal range",fmt("%.2f–%.2f mm",f.optDouble("lo"),f.optDouble("hi")));
    divider(mm);note(mm,"GPCC · 1981–2010. Each period uses its own rainfall thresholds. The weighted mean can fall outside the leading category.");
    LinearLayout zones=tile(WHITE);title(zones,PROV[pid/6]+"   /   "+PERIOD[period]);
    zones.addView(new RegionMap(this,book,pid,period,area,this::chooseArea),lp(-1,dp(210)));
    for(int j=0;j<6;j++){
      final int here=pid+j;int a=item(here,period).optInt("k");
      LinearLayout l=box(zones,true);l.setFocusable(true);l.setOnClickListener(v->chooseArea(here));
      l.setMinimumHeight(dp(46));grow(tx(l,(j==0?"":j+"   ")+name(here),14,here==area?SEA:INK,here==area));
      TextView badge=tx(l,LABEL[a],13,HUE[a],true);pad(badge,8,4);badge.setBackground(bg(FILL[a],7));
    }
    divider(zones);
    note(zones,fmt("%,.0f km²  ·  ",region.optDouble("km2"))+(area==pid?region.optInt("size")+" districts":join(region.optJSONArray("districts"))));
    action(body,"Check this forecast period",WHITE,SEA,v->{
      screen=1;route=updated&&live?1:period>0&&period<13?0:2;ref=range=0;month=period;
      scope=area/6+1;level=area%6+1;misses=false;limit=10;show();
    });gap(body,12);
  }
  void select(int m){period=m;show();}
  String join(JSONArray a){List<String>x=new ArrayList<>();for(int j=0;j<a.length();j++)x.add(a.optString(j));return TextUtils.join(", ",x);}
  void dialog(String title,String text){
    new AlertDialog.Builder(this,android.R.style.Theme_Material_Light_Dialog_Alert).setTitle(title).setMessage(text).setPositiveButton("Close",null).show();
  }
  void factors(JSONObject f){
    StringBuilder t=new StringBuilder(f.optString("evidence")+"\n\n"+f.optString("context"));
    JSONArray ms=f.optJSONArray("models");
    if(ms.length()>0){
      t.append("\n\nModel rainfall anomalies\n");
      for(int j=0;j<ms.length();j++){
        JSONArray q=ms.optJSONArray(j);t.append(q.optString(0).replace('_',' ')+"   "+signed(q.optDouble(1))+" mm\n");
      }
      t.append("\nFive related model means from three families. The forecast uses the combined NMME field. Ocean and height indicators provide context only.");
    }
    t.append("\n\nThe MJO, jet position, individual disturbances and low-pressure tracks require shorter-range observations.");
    dialog(name(area)+" · "+PERIOD[period],t.toString());
  }
  void archive(){
    if(cases==null){tx(body,"Opening backtests…",18,INK,true);return;}
    LinearLayout filters=tile(WHITE);title(filters,"Historical backtest");
    action(filters,"2024 expert panel · Provincial review",SEA,PALE,v->panel());gap(filters,8);
    selector(filters,"Issue window",ROUTES,route,j->{route=j;month=-1;range=0;});
    selector(filters,"Province",new String[]{"All four provinces","Sindh","Punjab","KPK","Balochistan"},scope,j->{scope=j;if(level>1)level=0;});
    String[] areaNames=new String[scope>0?7:2];areaNames[0]="Sub-regions";areaNames[1]="Whole province";
    for(int j=2;j<areaNames.length;j++)areaNames[j]=name(6*(scope-1)+j-1);
    selector(filters,"Unit",areaNames,level,j->level=j);
    selector(filters,"Year",YEARS,range,j->range=j);
    int[] choices=route<2?new int[]{-1,-2,-3,-4,-5,1,2,3,4,5,6,7,8,9,10,11,12}:
        route==2?new int[]{0,13,14,15,16}:route==5?new int[]{15}:route==6?new int[]{17}:route==7?new int[]{-1,6,7,8}:new int[]{-1,6,7,8,9};
    if((route==2||route==5||route==6)&&month<0)month=choices[0];
    String[] labels=new String[choices.length];int now=0;
    for(int j=0;j<choices.length;j++){int m=choices[j];labels[j]=m==-1?"All months":m<0?SEASONS[-m-2]+" months":m==17?PERIOD[m]:TARGET[m];if(m==month)now=j;}
    selector(filters,"Target",labels,now,j->month=choices[j]);
    note(filters,(route<3?"2019–Sep 2026 · Retrospective":"2021–26 · Earlier regional study")+" · "+(route==1||route==3||route==4?"Previous calendar month":"Earlier issue")+"\nProvinces and zones are scored separately.");
    gap(filters,8);
    LinearLayout refs=box(filters,true);
    for(int j=0;j<3;j++){
      final int id=j;TextView t=action(refs,REF[j],ref==j?WHITE:SEA,ref==j?SEA:PALE,v->{ref=id;limit=10;show();});grow(t);pad(t,0,8);
    }
    int[] hits=new int[3];int total=0,wet=0;ArrayList<Archive.Row> visible=new ArrayList<>();
    for(Archive.Row r:cases)if(r.pass(route,range,scope,level,month)){
      total++;for(int i=0;i<3;i++)if(r.k==r.actual(i))hits[i]++;
      if(r.actual(ref)==2)wet++;
      if(!misses||r.k!=r.actual(ref))visible.add(r);
    }
    LinearLayout summary=tile(NAVY);
    if(total==0){tx(summary,"No verified cases for this combination.",16,WHITE,true);gap(summary,6);tx(summary,"Change the year or forecast period.",14,MINT,false);return;}
    tx(summary,REF[ref]+"    /    "+(level==1?"PROVINCES":"SUB-REGIONS"),12,MINT,true);
    gap(summary,5);tx(summary,pct((double)hits[ref]/total)+"   ·   "+hits[ref]+"/"+total+" correct",21,WHITE,true);
    gap(summary,5);tx(summary,(total-hits[ref])+" missed   ·   Always Above "+wet+"/"+total,14,WHITE,false);
    gap(summary,7);tx(summary,"GPCC "+hits[0]+"    CHIRPS "+hits[1]+"    GPCP "+hits[2]+"    / "+total,12,MINT,true);
    gap(summary,5);tx(summary,"GPCC gauge grid · CHIRPS and GPCP satellite blends. Filters change the sample size.",12,WHITE,false);
    LinearLayout results=tile(WHITE);LinearLayout row=box(results,true);
    grow(tx(row,"Cases · "+visible.size(),17,INK,true));action(row,misses?"Show all":"Misses only",SEA,PALE,v->{misses=!misses;limit=10;show();});
    gap(results,6);note(results,"Tap a case for measured totals and all three checks.");
    for(int j=0;j<Math.min(visible.size(),limit);j++){
      Archive.Row r=visible.get(j);divider(results);
      LinearLayout l=box(results,false);l.setFocusable(true);l.setOnClickListener(v->detail(r));pad(l,0,4);
      tx(l,name(r.area)+" · "+r.time(),14,INK,true);gap(l,4);
      tx(l,LABEL[r.k]+" → "+LABEL[r.actual(ref)]+"    "+r.value(ref)+" mm    "+(r.k==r.actual(ref)?"Hit":"Miss"),13,r.k==r.actual(ref)?SEA:HUE[0],true);
    }
    if(visible.size()>limit)action(results,"Show more",SEA,PALE,v->{int y=scroll.getScrollY();limit+=12;show();scroll.post(()->scroll.scrollTo(0,y));});
    action(body,"Save selected cases · CSV",WHITE,SEA,v->save("results","text/csv","TMD-"+REF[ref]+"-backtest.csv"));
    gap(body,12);
  }
  void detail(Archive.Row r){
    StringBuilder msg=new StringBuilder(ROUTES[r.mode]+"\nIssue "+r.a[5]+"\nForecast · "+LABEL[r.k]+" normal\nWeight "+fmt("%.1f%%",r.i(6)/10.0)+"\nWeighted estimate "+r.a[7]+" mm\n");
    for(int j=0;j<3;j++)msg.append("\n"+REF[j]+" · "+LABEL[r.actual(j)]+" · "+(r.k==r.actual(j)?"Hit":"Miss")+"\nTotal "+r.value(j)+" mm\nNear "+r.a[10+j*4]+"–"+r.a[11+j*4]+" mm\n");
    dialog(name(r.area)+" · "+r.time(),msg.toString());
  }
  void panel(){
    String msg="Grand Weather Alliance · June–September 2024\n36 forecasters   /   64 locations\n\n"
      +"The published panel mean and the PMD rainfall category agreed in all four provinces in this one season.\n\n"
      +"Forecast departure → PMD departure\n"
      +"Sindh   +103.9% → +110.2%   (302.3 mm)\n"
      +"Punjab   +19.4% → +39.5%   (365.2 mm)\n"
      +"KPK   +8.1% → −6.3%   (273.9 mm)\n"
      +"Balochistan   +140.2% → +94.4%   (131.2 mm)\n\n"
      +"CHIRPS / GPCC departures\nSindh   +61.6% / +76.9%\nPunjab   +45.2% / +33.9%\nKPK   −1.1% / −18.6%\nBalochistan   +99.4% / +100.6%\n\n"
      +"Umar Muhammad Tariq had the smallest mean absolute error over the four provinces, 12.59 percentage points. Umair Dero led the gauge category comparison with 25 of 45. Ghulam Murtaza matched CHIRPS at 41 of 64 locations.\n\n"
      +"The panel considered southern rainfall, the tracks of Bay of Bengal systems and the north–south contrast. The outlook and gridded references use 1991–2020 normals. PMD uses 1961–2010. The panel’s five categories are separate from TMD’s three. A single season cannot establish long-term accuracy.";
    dialog("Provincial review · 2024",msg);
  }
  void tools(){
    LinearLayout u=tile(WHITE);title(u,"Monthly update · 2027");
    para(u,"Use the preceding month’s NOAA NMME file for an updated rainfall estimate across all 24 areas. The December outlook remains available.");
    String[] months=Arrays.copyOfRange(PERIOD,1,13);
    selector(u,"Target month",months,requestMonth-1,j->requestMonth=j+1);
    String key=AnnualGrid.key(requestMonth);
    note(u,"Expected issue "+key.substring(0,4)+"-"+key.substring(4)+" · NOAA CPC · About 3 MB");
    gap(u,8);
    if(busy)para(u,"Checking issue date, grid and coverage…");
    else if(key.compareTo(AnnualGrid.current())<=0)
      action(u,"Fetch "+PERIOD[requestMonth]+" guidance",WHITE,SEA,v->refresh(requestMonth));
    else para(u,"This issue is still in the future. Return during the preceding month.");
    gap(u,7);
    if(revision!=null)action(u,"Open saved update · "+PERIOD[revisedMonth],SEA,PALE,v->{screen=0;period=revisedMonth;live=true;show();});
    note(u,"The latest successful update is kept on this device. Seasonal totals and exports retain the original issue.");
    LinearLayout launch=tile(WHITE);title(launch,"Opening screen");
    SharedPreferences options=getSharedPreferences("regional",0);
    selector(launch,"Open TMD on",new String[]{"Seasonal","Weather"},options.getBoolean("weatherFirst",false)?1:0,
        n->options.edit().putBoolean("weatherFirst",n==1).apply());
    note(launch,"Weather and Seasonal use Android System WebView. If it cannot start, TMD opens in the offline archive.");
    LinearLayout save=tile(WHITE);title(save,"Offline reports");
    action(save,"Save 2027 outlook · HTML",SEA,PALE,v->save("annual.html","text/html","TMD-Outlook-2027.html"));gap(save,8);
    action(save,"Save all original forecasts · CSV",SEA,PALE,v->save("annual.csv","text/csv","TMD-Outlook-2027.csv"));
    LinearLayout about=tile(WHITE);title(about,"Forecast method");
    para(about,"Below, near and above normal use three separate scores. Regional rainfall receives 80% of the standardised model signal and the provincial field receives 20%.");
    para(about,"The December 2026 issue combines Pacific analogues with NMME through August. September–December use historical estimates. Full-year and monsoon totals combine these sources.");
    para(about,"Winter is grouped by western disturbance activity. March is displayed under pre-monsoon although westerly systems can still occur. Seasonal groupings are reporting conventions.");
    para(about,"GPCC is a gauge analysis. CHIRPS and GPCP combine satellite and gauge information. Each has its own thresholds. The 2.5° GPCP grid is coarse for small zones.");
    note(about,"Based on NOAA CPC and PSL, DWD, CHC and WFP data. Inspired by the Grand Weather Alliance 2024 panel format. These are TMD estimates. A 90% accuracy target has not been demonstrated.");
  }
  JSONObject[] restore(JSONArray data,int m){
    try{
      if(m<1||m>12)return null;
      JSONArray vals=new JSONArray(getSharedPreferences("regional",0).getString("field","[]"));
      if(vals.length()!=24)return null;
      double[] a=new double[24];
      for(int j=0;j<24;j++)a[j]=vals.getDouble(j);
      return revise(data,m,a);
    }catch(Exception e){return null;}
  }
  JSONObject[] revise(JSONArray data,int m,double[] a)throws JSONException{
    JSONObject[] x=new JSONObject[24];for(int j=0;j<24;j++)x[j]=AnnualGrid.revise(data,j,m,a);return x;
  }
  void refresh(final int m){
    if(busy||AnnualGrid.key(m).compareTo(AnnualGrid.current())>0)return;
    busy=true;show();
    io.execute(()->{
      try(InputStream stream=Network.load(Uri.parse("https://tmd.invalid/net/nmme?issue="+AnnualGrid.key(m)+"&model=NMME&variable=prate")).getData()){
        double[] a=AnnualGrid.read(stream,m,book);JSONObject[] x=revise(book,m,a);
        if(!getSharedPreferences("regional",0).edit().putInt("last",m).putString("field",new JSONArray(a).toString()).commit())throw new IOException();
        runOnUiThread(()->{busy=false;if(active()){revision=x;revisedMonth=m;live=true;period=m;screen=0;show();}});
      }catch(Exception e){
        runOnUiThread(()->{busy=false;if(active()){show();toast("NOAA issue unavailable or invalid. Saved guidance was kept.");}});
      }
    });
  }
  void save(String what,String mime,String filename){
    pending=what;
    try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE,filename),33);}
    catch(Exception e){pending=null;toast("Document picker unavailable.");}
  }
  protected void onActivityResult(int req,int result,Intent data){
    super.onActivityResult(req,result,data);
    if(req!=33||result!=RESULT_OK||data==null||data.getData()==null||pending==null)return;
    final Uri uri=data.getData();final String filename=pending;pending=null;
    if(!"content".equals(uri.getScheme())){toast("Choose a document folder.");return;}
    final int how=route,when=range,where=scope,lvl=level,m=month,reference=ref;final boolean errors=misses;
    io.execute(()->{
      try(OutputStream os=getContentResolver().openOutputStream(uri,"wt")){
        if("results".equals(filename)){
          StringBuilder csv=new StringBuilder("area,period,issue,forecast,GPCC,GPCC_mm,CHIRPS,CHIRPS_mm,GPCP,GPCP_mm\r\n");
          for(Archive.Row r:cases)if(r.pass(how,when,where,lvl,m)&&(!errors||r.k!=r.actual(reference))){
            csv.append(name(r.area)+","+r.time()+","+r.a[5]+","+LABEL[r.k]);for(int j=0;j<3;j++)csv.append(","+LABEL[r.actual(j)]+","+r.value(j));csv.append("\r\n");
          }
          os.write(csv.toString().getBytes("UTF-8"));
        }else os.write(readAsset(filename));
        os.flush();runOnUiThread(()->toast("File saved"));
      }catch(Exception e){runOnUiThread(()->toast("File could not be saved"));}
    });
  }
  protected void onSaveInstanceState(Bundle b){super.onSaveInstanceState(b);b.putIntArray("settings",new int[]{screen,area,period,route,ref,range,scope,level,month,misses?1:0,limit});b.putString("pending",pending);b.putInt("requestMonth",requestMonth);b.putBoolean("live",live);}
  protected void onNewIntent(Intent i){super.onNewIntent(i);screen=0;show();}
  public void onBackPressed(){if(screen!=0){screen=0;show();}else finish();}
  protected void onDestroy(){io.shutdown();super.onDestroy();}
}
