package pk.tmd.weather;
import android.appwidget.*;
import android.content.Context;
public class WeatherWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c,AppWidgetManager app,int[] ids){Monitor.update(c);Monitor.schedule(c);}
    @Override public void onDisabled(Context c){Monitor.schedule(c);}
}
