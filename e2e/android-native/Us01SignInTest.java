package com.charifmahmoudi.invite.evidence;

import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.BySelector;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.UiObject2;
import androidx.test.uiautomator.Until;
import java.io.File;
import java.util.regex.Pattern;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

/**
 * Native Android acceptance evidence for US-01.
 *
 * <p>The screenshot is written only after the signed-in activity discovery screen is visible.
 */
@RunWith(AndroidJUnit4.class)
public final class Us01SignInTest {
  private static final String APP_ID = "com.charifmahmoudi.invite";
  private static final long SCREEN_TIMEOUT_MS = 60_000L;
  private UiDevice device;
  private Context targetContext;

  @Before
  public void launchCleanApplication() throws Exception {
    device = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
    targetContext = InstrumentationRegistry.getInstrumentation().getTargetContext();

    // The host clears the app before starting instrumentation. Clearing it here kills the runner.
    Intent launchIntent = targetContext.getPackageManager().getLaunchIntentForPackage(APP_ID);
    assertNotNull("Invite launch intent must exist", launchIntent);
    launchIntent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TASK | Intent.FLAG_ACTIVITY_NEW_TASK);
    targetContext.startActivity(launchIntent);

    assertTrue(
        "Welcome screen did not become visible",
        device.wait(Until.hasObject(testId("welcome-screen")), SCREEN_TIMEOUT_MS));
  }

  @Test
  public void returningMemberCanSignInAndCaptureEvidence() throws Exception {
    UiObject2 signIn = findWithDownwardScroll("welcome-sign-in");
    assertNotNull("Sign-in action must be reachable", signIn);
    signIn.click();

    assertTrue(
        "Sign-in screen did not become visible",
        device.wait(Until.hasObject(testId("auth-sign-in-screen")), SCREEN_TIMEOUT_MS));

    replaceText("auth-email", "demo@invite.app");
    replaceText("auth-password", "invite-demo");
    UiObject2 submit = findWithDownwardScroll("auth-submit");
    assertNotNull("Sign-in submit button must exist", submit);
    submit.click();

    BySelector heading = By.text("What sounds good?").pkg(APP_ID);
    assertTrue(
        "Authenticated activity discovery screen did not become visible",
        device.wait(Until.hasObject(heading), SCREEN_TIMEOUT_MS));
    assertTrue(
        "Expected the signed-in fixture member on Plans",
        device.wait(Until.hasObject(By.textStartsWith("Hi Alex").pkg(APP_ID)), SCREEN_TIMEOUT_MS));
    device.waitForIdle(2000);
    assertTrue("Plans is no longer visible", device.hasObject(heading));

    File files = targetContext.getExternalFilesDir(null);
    assertNotNull("External files directory unavailable", files);
    File evidenceDirectory = new File(files, "evidence/US-01");
    assertTrue(
        "Evidence directory could not be created",
        evidenceDirectory.exists() || evidenceDirectory.mkdirs());
    File screenshot = new File(evidenceDirectory, "01-returning-member-signed-in.png");
    assertTrue("Assertion-backed screenshot could not be saved", device.takeScreenshot(screenshot));
    Bitmap image = BitmapFactory.decodeFile(screenshot.getAbsolutePath());
    assertNotNull("Cannot decode screenshot", image);
    try {
      assertTrue("Expected a full-screen portrait image",
          image.getWidth() == device.getDisplayWidth()
              && image.getHeight() == device.getDisplayHeight()
              && image.getHeight() > image.getWidth());
      assertTrue("Empty frame in application area", hasContent(image));
    } finally {
      image.recycle();
    }

    // A node can be "visible" while Android's navigation bar owns the tap.
    // Validate the real hit targets before the host can publish the capture.
    openTab("tab-people", By.text("People worth inviting").pkg(APP_ID));
    openTab("tab-invites", By.text("Invitations").pkg(APP_ID));
    openTab("tab-profile", testId("profile-summary"));
    openTab("tab-plans", heading);
  }

  private void openTab(String id, BySelector destination) {
    UiObject2 tab = device.wait(Until.findObject(testId(id)), 10_000L);
    assertNotNull("Missing tab: " + id, tab);
    tab.click();
    assertTrue("Tab did not open its destination: " + id,
        device.wait(Until.hasObject(destination), 15_000L));
    device.waitForIdle(1000);
    assertTrue("Tab left Invite: " + id, APP_ID.equals(device.getCurrentPackageName()));
  }

  // Ignore system bars, which can be visible even when the app surface is blank.
  private static boolean hasContent(Bitmap image) {
    int background = image.getPixel(image.getWidth() / 2, image.getHeight() / 2);
    int different = 0;
    for (int y = image.getHeight() / 8; y < image.getHeight() * 7 / 8; y += 12) {
      for (int x = image.getWidth() / 8; x < image.getWidth() * 7 / 8; x += 12) {
        if (image.getPixel(x, y) != background && ++different > 100) return true;
      }
    }
    return false;
  }

  // React Native exposes raw testIDs; native Android resources can be package-qualified.
  private static BySelector testId(String id) {
    String pattern = "(?:" + Pattern.quote(APP_ID + ":id/") + ")?" + Pattern.quote(id);
    return By.res(Pattern.compile(pattern)).pkg(APP_ID);
  }

  private void replaceText(String resourceId, String value) {
    UiObject2 field = device.wait(Until.findObject(testId(resourceId)), SCREEN_TIMEOUT_MS);
    assertNotNull(resourceId + " must exist", field);
    // Accessibility setText avoids the keyboard and an unconditional Back navigation.
    field.setText(value);
    device.waitForIdle(1000);
  }

  private UiObject2 findWithDownwardScroll(String resourceId) {
    for (int attempt = 0; attempt < 5; attempt++) {
      UiObject2 candidate = device.wait(Until.findObject(testId(resourceId)), 1500L);
      if (candidate != null) {
        return candidate;
      }
      device.swipe(
          device.getDisplayWidth() / 2,
          (device.getDisplayHeight() * 3) / 4,
          device.getDisplayWidth() / 2,
          device.getDisplayHeight() / 4,
          20);
    }
    return device.wait(Until.findObject(testId(resourceId)), 1500L);
  }
}
