package com.webdrop.reminders;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** true while WebDrop itself is on screen: then the app shows the character, not the overlay */
    static volatile boolean visible = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(OverlayPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onResume() { super.onResume(); visible = true; }

    @Override
    public void onPause() { visible = false; super.onPause(); }
}
