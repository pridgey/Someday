package com.pridgey.someday

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.activity.ComponentActivity
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.hasContentDescription
import androidx.test.core.app.ApplicationProvider
import com.pridgey.someday.data.AppData
import com.pridgey.someday.data.Priority
import com.pridgey.someday.data.Saving
import com.pridgey.someday.data.Settings
import com.pridgey.someday.data.SomedayRepository
import com.pridgey.someday.data.Status
import com.pridgey.someday.data.Strategy
import com.pridgey.someday.data.Updater
import com.pridgey.someday.data.User
import com.pridgey.someday.data.WantList
import com.pridgey.someday.data.addMonths
import com.pridgey.someday.data.currentMonthKey
import com.pridgey.someday.ui.SomedayApp
import java.io.File
import java.time.LocalDate
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Renders the main screens to PNGs in app/build/screenshots for design review, folded (phone
 * width) and unfolded. A fictional account; nothing touches the network.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35])
class ScreenshotTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val out = File("build/screenshots").apply { mkdirs() }

    private fun seeded(): SomedayRepository {
        val app = ApplicationProvider.getApplicationContext<android.app.Application>()
        val repo = SomedayRepository(app)
        val lists = listOf(
            WantList("l1", "Wishlist", "wishlist", "1"),
            WantList("l2", "Kitchen", "kitchen", "2"),
            WantList("l3", "Big purchases", "big-purchases", "3"),
        )
        val month = currentMonthKey()
        val today = LocalDate.now()
        val items = listOf(
            item("Espresso machine", 64900, Priority.HIGH, list = "l2", target = addMonths(month, 5)).copy(id = "i1", category = "Home", links = listOf("https://www.williams-sonoma.com/x", "https://www.amazon.com/x"), details = "The one with the steam wand, any colour but red."),
            item("Road bike", 189900, Priority.MEDIUM, list = "l3").copy(id = "i2", category = "Hobby", links = listOf("https://www.rei.com/x")),
            item("Wool sweater", 12800, Priority.LOW, saving = false, list = "l1").copy(id = "i3", category = "Style", details = "Size M, the green one."),
            item("Kindle Paperwhite", 14999, Priority.HIGH, saving = false, list = "l1").copy(id = "i4", links = listOf("https://www.amazon.com/x"), created = "9"),
            item("Dutch oven", 35000, Priority.MEDIUM, saving = false, list = "l2", private = true).copy(id = "i5", category = "Home"),
            item("Weekend in Lisbon", 120000, Priority.HIGH, list = "l3", target = addMonths(month, 9)).copy(id = "i6", category = "Travel"),
            item("Headphones", 29900, saving = false, list = "l1", status = Status.PURCHASED).copy(id = "i7", purchasedOn = today.minusDays(9).toString()),
        )
        val savings = listOf(
            Saving("s1", "i1", 20000, today.minusDays(40).toString(), "Birthday money", "1"),
            Saving("s2", "i1", 15000, today.minusDays(3).toString(), "", "2"),
            Saving("s3", "i2", 30000, today.minusDays(12).toString(), "Skipped takeout", "3"),
            Saving("s4", "i6", 25000, today.minusDays(1).toString(), "", "4"),
        )
        repo.seed(
            User("u1", "sam@example.com", "Sam", "abcdefghijkl"),
            AppData(lists, items, savings, Settings("USD", 45000, Strategy.BALANCED)),
        )
        return repo
    }

    private fun shoot(name: String, dialog: Boolean = false) {
        compose.waitForIdle()
        val view = if (dialog) org.robolectric.shadows.ShadowDialog.getLatestDialog().window!!.decorView else compose.activity.window.decorView
        val bitmap = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
        compose.runOnUiThread { view.draw(Canvas(bitmap)) }
        File(out, "$name.png").outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 90, it) }
    }

    private fun tour(prefix: String) {
        val app = ApplicationProvider.getApplicationContext<android.app.Application>()
        val repo = seeded()
        compose.setContent { SomedayApp(repo, Updater(app)) }
        shoot("$prefix-home")
        compose.onAllNodesWithText("Wants").onFirst().performClick()
        shoot("$prefix-wants")
        compose.onAllNodesWithText("Savings").onFirst().performClick()
        shoot("$prefix-savings")
        compose.onAllNodesWithText("Settings").onFirst().performClick()
        shoot("$prefix-settings")
        compose.onAllNodesWithText("Make a gift link").onFirst().performClick()
        shoot("$prefix-giftlink")
        compose.onAllNodesWithText("Wants").onFirst().performClick()
        if (prefix == "folded") compose.onAllNodes(hasContentDescription("Add something")).onFirst().performClick()
        else compose.onAllNodesWithText("Espresso machine").onFirst().performClick()
        shoot("$prefix-editor", dialog = true)
    }

    @Test @Config(qualifiers = "w392dp-h860dp-xxhdpi")
    fun folded() = tour("folded")

    @Test @Config(qualifiers = "w840dp-h900dp-xhdpi")
    fun unfolded() = tour("unfolded")

    @Test @Config(qualifiers = "w392dp-h860dp-xxhdpi")
    fun signIn() {
        val app = ApplicationProvider.getApplicationContext<android.app.Application>()
        compose.setContent { SomedayApp(SomedayRepository(app), Updater(app)) }
        compose.waitUntil(5000) { compose.onAllNodesWithText("Sign in").fetchSemanticsNodes().isNotEmpty() }
        shoot("signin")
    }
}
