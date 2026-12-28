package pk.tmd.weather;

import android.net.Uri;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.util.HashMap;
import java.util.Map;

// Only bundled code runs in the forecast WebView. Routes never accept a user-supplied host.
final class Network {
    static String endpoint(String route) {
        switch (route) {
            case "season": return "https://seasonal-api.open-meteo.com/v1/seasonal";
            case "archive": return "https://archive-api.open-meteo.com/v1/archive";
            case "air": return "https://air-quality-api.open-meteo.com/v1/air-quality";
            case "wx": return "https://api.open-meteo.com/v1/forecast";
            case "members": return "https://ensemble-api.open-meteo.com/v1/ensemble";
            case "runs": return "https://single-runs-api.open-meteo.com/v1/forecast";
            case "search": return "https://geocoding-api.open-meteo.com/v1/search";
            case "eu": return "https://view.eumetsat.int/geoserver/ows";
            case "gibs": return "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi";
            default: return null;
        }
    }
    static WebResourceResponse reply(int status, String type, InputStream bytes) {
        Map<String,String> headers = new HashMap<>();
        headers.put("Cache-Control","no-store");
        headers.put("X-Content-Type-Options","nosniff");
        return new WebResourceResponse(type,type.startsWith("image/") ? null : "UTF-8",status,status==200?"OK":"Unavailable",headers,bytes);
    }
    static WebResourceResponse failure() {
        return reply(503,"text/plain",new ByteArrayInputStream(new byte[0]));
    }
    static WebResourceResponse load(Uri uri) {
        String route=uri.getLastPathSegment(), query=uri.getEncodedQuery();
        if(route==null || query==null || query.length()>3000) return failure();
        if("track".equals(route)){
            try{
                double lat=Double.parseDouble(uri.getQueryParameter("latitude"));
                double lon=Double.parseDouble(uri.getQueryParameter("longitude"));
                String out=Scan.report(lat,lon);
                return reply(200,"application/json",new ByteArrayInputStream(out.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
            }catch(Exception ignored){return failure();}
        }
        if("india".equals(route)||"jtwc".equals(route)){
            try {
                String name=uri.getQueryParameter("file"),address;
                boolean india="india".equals(route);
                if(india){
                    String dir="https://dss.imd.gov.in/dwr_img/GIS/";
                    if(name==null)address=dir+"marine.php?action=cyclone_geojson_files";
                    else{
                        if(!name.matches("(?i)Cyclone/[A-Za-z0-9_ ./-]{1,180}[.]geojson")||name.contains(".."))return failure();
                        address=dir+name.replace(" ","%20");
                    }
                }else{
                    String dir="https://www.metoc.navy.mil/jtwc/";
                    if(name==null)address=dir+"rss/jtwc.rss";
                    else{
                        if(!name.matches("(?:io|wp|sh|ep|cp)[0-9]{4}"))return failure();
                        address=dir+"products/"+name+".tcw";
                    }
                }
                return reply(200,india?"application/json":"text/plain",new ByteArrayInputStream(Scan.read(address,0)));
            }catch(Exception unavailable){return failure();}
        }
        String fixed=Climate.address(route,uri);
        String root=fixed==null?endpoint(route):fixed;
        if(root==null) return failure();
        boolean map=route.equals("eu")||route.equals("gibs");
        boolean image=map && "GetMap".equals(uri.getQueryParameter("request"));
        if(map&&!image&&!"GetCapabilities".equals(uri.getQueryParameter("request"))) return failure();
        HttpURLConnection conn=null;
        try {
            conn=(HttpURLConnection)URI.create(fixed!=null?fixed:root+"?"+query).toURL().openConnection();
            conn.setUseCaches(false);
            conn.setInstanceFollowRedirects(false);
            conn.setRequestProperty("User-Agent","TMD/2.9.6 (Android weather viewer)");
            conn.setConnectTimeout(9500);
            conn.setReadTimeout(16500);
            if(conn.getResponseCode()!=200) return failure();
            String type=conn.getContentType();
            if(image && (type==null || !type.startsWith("image/png"))) return failure();
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            try(InputStream in=conn.getInputStream()) {
                byte[] b=new byte[16384]; int n;
                while((n=in.read(b))!=-1) {
                    if(out.size()+n>(map?6500000:fixed!=null?4400000:"archive".equals(route)?1400000:700000)) throw new IOException("Data limit");
                    out.write(b,0,n);
                }
            }
            WebResourceResponse response=reply(200,fixed!=null?("nmme".equals(route)?"application/octet-stream":"text/plain"):image?"image/png":map?"text/xml":"application/json",new ByteArrayInputStream(out.toByteArray()));
            String warning=conn.getHeaderField("Warning");
            if(image && warning!=null && warning.length()<1024 && warning.matches("[ -~]+")) {
                response.getResponseHeaders().put("X-Image-Warning",warning);
            }
            return response;
        } catch (Exception unavailable) { return failure(); }
        finally { if(conn!=null) conn.disconnect(); }
    }
}
