package io.github.carlolucibello.cosenza3d;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import android.accessibilityservice.AccessibilityService;
import android.app.Activity;
import android.app.Application;
import android.app.Instrumentation;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.function.BooleanSupplier;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Plays through start, map, pause, site, exit, return and recovery. Run by android/collauda.sh, which collects the captures. */
@RunWith(AndroidJUnit4.class)
public class GiocoTest {

    private static final long LOADING = TimeUnit.MINUTES.toMillis(8);
    private static final long REACTION = TimeUnit.MINUTES.toMillis(1);

    private final Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();
    private final Context context = instrumentation.getTargetContext();
    private volatile MainActivity game;
    private volatile boolean visible;

    // ActivityScenario waits for the main thread to be idle, which a game that never stops drawing may not allow.
    @Test(timeout = 15 * 60 * 1000)
    public void giocoMappaPausaERitorno() throws Exception {
        ((Application) context.getApplicationContext()).registerActivityLifecycleCallbacks(new Lifecycle());
        open();

        waitForPage("document.body?.dataset.ready === 'true'", LOADING);
        assertEquals("Gioco in verticale", "true", eval("innerWidth > innerHeight"));
        assertEquals("Canvas vuoto", "true", eval("document.querySelector('#view').width > 1"));
        // Without a GPU each of the first frames can take a minute, and until then the screen shows the loading page.
        eval("(function wait(frames) { window.drawn = !frames; if (frames) requestAnimationFrame(() => wait(frames - 1)) })(2)");
        waitForPage("window.drawn", LOADING);
        capture("gioco");

        eval("document.querySelector('#mini').click()");
        waitForPage("document.querySelector('#panel').open && document.querySelector('#atlas').width > 0", REACTION);
        capture("mappa");

        back();
        waitForPage("!document.querySelector('#panel').open", REACTION);
        back();
        waitForPage("document.querySelector('#panel').open && /in pausa/.test(document.querySelector('#title').textContent)", REACTION);
        capture("pausa");

        IntentFilter link = new IntentFilter(Intent.ACTION_VIEW);
        link.addDataScheme("https");
        Instrumentation.ActivityMonitor browser = instrumentation.addMonitor(link, null, true);
        eval("[...document.querySelectorAll('#content button')].find(b => b.textContent.includes('Apri il sito')).click()");
        waitFor("Il sito non si apre nel browser", () -> browser.getHits() > 0, REACTION);

        back();
        waitFor("Il gesto Indietro non lascia il gioco", () -> !visible, REACTION);
        open();
        waitForPage("document.querySelector('#panel').open", REACTION);

        MainActivity before = game;
        instrumentation.runOnMainSync(() -> before.getBridge().getWebView().loadUrl("chrome://crash"));
        waitFor("Il gioco non riparte se Android ne chiude la pagina", () -> visible && game != before, REACTION);
        waitForPage("!!document.querySelector('#loading-progress')", REACTION);
    }

    private void open() {
        context.startActivity(new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        waitFor("L’app non si apre", () -> visible, REACTION);
    }

    private void back() {
        assertTrue(instrumentation.getUiAutomation().performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK));
    }

    private String eval(String script) throws InterruptedException {
        BlockingQueue<String> result = new LinkedBlockingQueue<>();
        game.getBridge().eval(script, result::add);
        String value = result.poll(30, TimeUnit.SECONDS);
        return value == null ? "La pagina non risponde" : value;
    }

    private void waitForPage(String condition, long time) throws Exception {
        long end = SystemClock.uptimeMillis() + time;
        while (!"true".equals(eval(condition))) {
            boolean stopped = "false".equals(eval("document.querySelector('#loading-retry')?.hidden ?? true"));
            String phase = eval("document.querySelector('#loading-status')?.innerText ?? document.body?.innerText");
            Log.i("Collaudo", phase);
            if (stopped || SystemClock.uptimeMillis() > end) {
                capture("errore");
                fail(condition + " · " + phase);
            }
            SystemClock.sleep(1000);
        }
    }

    private void waitFor(String problem, BooleanSupplier condition, long time) {
        long end = SystemClock.uptimeMillis() + time;
        while (!condition.getAsBoolean()) {
            assertTrue(problem, SystemClock.uptimeMillis() < end);
            SystemClock.sleep(200);
        }
    }

    private void capture(String name) throws Exception {
        SystemClock.sleep(5000);
        Bitmap picture = instrumentation.getUiAutomation().takeScreenshot();
        assertNotNull("Cattura non riuscita", picture);
        try (OutputStream file = new FileOutputStream(new File(context.getFilesDir(), name + ".png"))) {
            picture.compress(Bitmap.CompressFormat.PNG, 100, file);
        }
    }

    private class Lifecycle implements Application.ActivityLifecycleCallbacks {

        @Override
        public void onActivityCreated(Activity activity, Bundle state) {}

        @Override
        public void onActivityStarted(Activity activity) {}

        @Override
        public void onActivityResumed(Activity activity) {
            game = (MainActivity) activity;
            visible = true;
        }

        @Override
        public void onActivityPaused(Activity activity) {}

        @Override
        public void onActivityStopped(Activity activity) {
            if (activity == game) visible = false;
        }

        @Override
        public void onActivitySaveInstanceState(Activity activity, Bundle state) {}

        @Override
        public void onActivityDestroyed(Activity activity) {}
    }
}
