package pk.tmd.weather;
import java.io.*;
import java.util.*;

final class Archive {
 static final String[] PERIOD={"Calendar year","January","February","March","April","May","June","July","August","September","October","November","December","January–February","Pre-monsoon","Monsoon","Post-monsoon","June–August"};
 static int season(int m){return m==1||m==2||m==12||m==13?0:m>=3&&m<=5||m==14?1:m>=6&&m<=9||m==15?2:3;}
 static int first(int mode){return mode>=3?2021:2019;}
 static class Row {
   int mode,year,month,area,k; String[] a;
   Row(String s){
    a=s.split("\t");if(a.length!=20)throw new IllegalArgumentException("Archive format");
    mode=i(0);year=i(1);month=i(2);area=i(3);k=i(4);
   }
   int i(int j){return Integer.parseInt(a[j]);}
   int actual(int ref){return i(8+4*ref);}
   String value(int ref){return a[9+ref*4];}
   boolean pass(int route,int range,int scope,int level,int month){
    if(mode!=route||month>=0&&month!=this.month)return false;
    if(month<-1&&season(this.month)!=-month-2)return false;
    if(range==1&&year<2025||range==2&&(year<2021||year>2024)||range>2&&year!=2029-range)return false;
    if(scope!=0&&scope-1!=area/6)return false;
    return level==0?area%6!=0:area%6==level-1;
   }
   String time(){return PERIOD[month]+" "+year;}
 }
 static ArrayList<Row> read(InputStream stream)throws IOException{
   ArrayList<Row> list=new ArrayList<>();
   String size;try(BufferedReader r=new BufferedReader(new InputStreamReader(stream,"UTF-8"))){
     size=r.readLine();String line;while((line=r.readLine())!=null)list.add(new Row(line));
   }
   if(list.size()!=Integer.parseInt(size))throw new IOException("Incomplete archive");
   Collections.reverse(list);return list;
 }
}
