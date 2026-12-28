package pk.tmd.weather;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.pdf.PdfDocument;
import android.net.Uri;
import android.util.Base64;
import android.widget.Toast;
import java.io.OutputStream;

final class Climate {
    static final String SITE="https://tmd-rain-pk.workspace-296761.chatgpt.site";
    static String address(String route,Uri uri){
        switch(route){
            case "bulletin": return SITE+"/bulletin.json";
            case "nino": return "https://psl.noaa.gov/data/correlation/nina34.anom.data";
            case "dmi": return "https://psl.noaa.gov/gcos_wgsp/Timeseries/Data/dmi.had.long.data";
            case "ao": return "https://psl.noaa.gov/data/correlation/ao.data";
            case "nao": return "https://psl.noaa.gov/data/correlation/nao.data";
            case "rmm": return "https://www.bom.gov.au/clim_data/IDCKGEM000/rmm.74toRealtime.txt";
            case "ersst":
                String year=uri.getQueryParameter("year");
                if(year==null || !year.matches("20[0-9]{2}"))return null;
                return "https://www.ncei.noaa.gov/pub/data/cmb/ersst/v5/ascii/ersst.v5."+year+".asc";
            case "nmme":
                String d=uri.getQueryParameter("issue"),m=uri.getQueryParameter("model"),v=uri.getQueryParameter("variable");
                if(d==null || !d.matches("20[0-9]{2}(0[1-9]|1[012])") ||
                   !("CFSv2".equals(m)||"NMME".equals(m)) || !("prate".equals(v)||"tmp2m".equals(v)))return null;
                return "https://ftp.cpc.ncep.noaa.gov/NMME/realtime_anom/ENSMEAN/"+d+"0800/"+m+"."+v+"."+d+".ENSMEAN.anom.nc";
            default:return null;
        }
    }
    private final Activity owner;
    private byte[] pending;
    private boolean pdf;
    Climate(Activity context){owner=context;}
    void note(String s){Toast.makeText(owner,s,Toast.LENGTH_SHORT).show();}
    void export(String encoded,boolean print,String name){
        if(owner.isDestroyed()||pending!=null||encoded==null||encoded.length()>4000000||name==null||!name.matches("20[0-9]{2}-[01][0-9]"))return;
        try{
            pending=Base64.decode(encoded,Base64.DEFAULT);
            pdf=print;
            BitmapFactory.Options opt=new BitmapFactory.Options();
            opt.inJustDecodeBounds=true;
            BitmapFactory.decodeByteArray(pending,0,pending.length,opt);
            if(opt.outWidth!=1080||opt.outHeight<800||opt.outHeight>3000||!"image/png".equals(opt.outMimeType))throw new IllegalArgumentException();
            Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(pdf?"application/pdf":"image/png").putExtra(Intent.EXTRA_TITLE,"SWD-"+name+(pdf?".pdf":".png"));
            owner.startActivityForResult(save,406);
        }catch(Exception ex){pending=null;note("Cannot open the save dialog.");}
    }
    void save(int result,Intent data){
        final byte[] bytes=pending; pending=null;
        if(result!=Activity.RESULT_OK||bytes==null||data==null||data.getData()==null)return;
        final Uri uri=data.getData();
        final boolean doc=pdf;
        new Thread(()->{
            try(OutputStream stream=owner.getContentResolver().openOutputStream(uri,"wt")){
                if(doc){
                    Bitmap image=BitmapFactory.decodeByteArray(bytes,0,bytes.length);
                    { PdfDocument file=new PdfDocument();try{
                        int h=image.getHeight()/2;
                        PdfDocument.Page page=file.startPage(new PdfDocument.PageInfo.Builder(540,h,1).create());
                        page.getCanvas().drawBitmap(image,null,new android.graphics.Rect(0,0,540,h),null);
                        file.finishPage(page);
                        file.writeTo(stream);
                    }finally{file.close();image.recycle();}}
                }else stream.write(bytes);
                stream.flush();
            }catch(Exception e){owner.runOnUiThread(()->note("Could not save the report."));return;}
            owner.runOnUiThread(()->note("Report saved."));
        }).start();
    }
}
