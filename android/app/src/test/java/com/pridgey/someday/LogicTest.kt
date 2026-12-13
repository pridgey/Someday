package com.pridgey.someday

import com.pridgey.someday.data.GiftLinkOptions
import com.pridgey.someday.data.Item
import com.pridgey.someday.data.Priority
import com.pridgey.someday.data.Saving
import com.pridgey.someday.data.Status
import com.pridgey.someday.data.Strategy
import com.pridgey.someday.data.WantList
import com.pridgey.someday.data.buildPlan
import com.pridgey.someday.data.describeGiftLink
import com.pridgey.someday.data.formatMoney
import com.pridgey.someday.data.giftLinkUrl
import com.pridgey.someday.data.itemMatches
import com.pridgey.someday.data.normalizeLink
import com.pridgey.someday.data.parseMoney
import com.pridgey.someday.data.requiredMonthlyForFinish
import com.pridgey.someday.data.SomedayRepository
import com.pridgey.someday.data.storeName
import com.pridgey.someday.data.toMajorUnits
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

fun item(
    id: String,
    price: Long,
    priority: Priority = Priority.MEDIUM,
    target: String? = null,
    saving: Boolean = true,
    list: String = "l1",
    private: Boolean = false,
    status: Status = Status.PLANNED,
) = Item(
    id = id, listId = list, name = id, price = price, category = "Tech", priority = priority, targetMonth = target,
    links = emptyList(), details = "", notes = "", image = "", imageUrl = "", saving = saving, private = private,
    status = status, purchasedOn = null, created = id, updated = id,
)

fun saving(itemId: String, amount: Long) = Saving("s-$itemId-$amount", itemId, amount, "2027-01-01", "", "2027-01-01")

/** Expected values come from running the web app's src/lib/planner.ts on the same inputs. */
class PlannerTest {
    private fun order(items: List<Item>, savings: List<Saving>, budget: Long, strategy: Strategy) =
        buildPlan(items, savings, budget, strategy, "2027-01")

    @Test fun simple() {
        val plan = order(listOf(item("a", 30000)), emptyList(), 10000, Strategy.PRIORITY)
        assertEquals("2027-03", plan.activeItems.single().fundedMonth)
        assertEquals(3, plan.activeItems.single().monthsToFund)
        assertEquals("2027-03", plan.completionMonth)
        assertEquals("a", plan.focusItem?.item?.id)
    }

    @Test fun priorityOrder() {
        val plan = order(
            listOf(item("a", 30000, Priority.LOW), item("b", 20000, Priority.HIGH)),
            listOf(saving("a", 5000)), 10000, Strategy.PRIORITY,
        )
        assertEquals(listOf("b" to "2027-02", "a" to "2027-05"), plan.activeItems.map { it.item.id to it.fundedMonth })
        assertEquals(5000L, plan.totalSaved)
        assertEquals(45000L, plan.totalRemaining)
        assertEquals("2027-05", plan.completionMonth)
    }

    @Test fun deadline() {
        val plan = order(listOf(item("a", 60000), item("b", 20000, target = "2027-03")), emptyList(), 15000, Strategy.DEADLINE)
        assertEquals(listOf("b" to "2027-02", "a" to "2027-06"), plan.activeItems.map { it.item.id to it.fundedMonth })
        assertEquals(true, plan.activeItems[0].onTrack)
        assertEquals(6667L, plan.monthlyRequiredByTargets)
        assertTrue(plan.targetsAchievable)
    }

    @Test fun balancedSkipsItemsNotSavedFor() {
        val plan = order(
            listOf(item("a", 50000, Priority.HIGH), item("b", 50000, Priority.LOW, target = "2027-06"), item("c", 10000, saving = false)),
            listOf(saving("b", 50000)), 12000, Strategy.BALANCED,
        )
        assertEquals(listOf("a", "b"), plan.activeItems.map { it.item.id })
        assertEquals("2027-05", plan.activeItems[0].fundedMonth)
        assertTrue(plan.activeItems[1].readyNow)
        assertEquals(100000L, plan.totalCost)
        assertEquals(1, plan.readyItems.size)
    }

    @Test fun finishBy() {
        assertEquals(8334L, requiredMonthlyForFinish(100000, "2027-12", "2027-01"))
        assertEquals(0L, requiredMonthlyForFinish(0, "2027-12", "2027-01"))
    }
}

class FormatTest {
    @Test fun money() {
        assertEquals("$1,250", formatMoney(125000))
        assertEquals("$12.50", formatMoney(1250))
        assertEquals("€40", formatMoney(4000, "EUR"))
        assertEquals(1999L, parseMoney("19.99"))
        assertEquals(120000L, parseMoney("$1,200"))
        assertEquals(0L, parseMoney("abc"))
        assertEquals("19.99", toMajorUnits(1999))
        assertEquals("20", toMajorUnits(2000))
    }
}

class StoresTest {
    @Test fun links() {
        assertEquals("https://amazon.com/", normalizeLink("amazon.com"))
        assertEquals("https://www.rei.com/product/1", normalizeLink(" https://www.rei.com/product/1 "))
        assertNull(normalizeLink("not a link"))
        assertNull(normalizeLink(""))
        assertEquals("Amazon", storeName("https://www.amazon.co.uk/dp/1"))
        assertEquals("Micro Center", storeName("https://www.microcenter.com/x"))
        assertEquals("example.com", storeName("https://www.example.com/x"))
    }
}

class GiftLinksTest {
    private val lists = listOf(WantList("l1", "Kitchen", "kitchen", "1"), WantList("l2", "Big stuff", "big-stuff", "2"))

    @Test fun url() {
        assertEquals("https://x.test/u/abc", giftLinkUrl("https://x.test/", "abc", GiftLinkOptions(null, null, "")))
        assertEquals(
            "https://x.test/u/abc?lists=kitchen,big-stuff&max=50&title=Birthday+2027",
            giftLinkUrl("https://x.test", "abc", GiftLinkOptions(listOf("kitchen", "big-stuff"), 50, "  Birthday   2027 ")),
        )
    }

    @Test fun matching() {
        val all = GiftLinkOptions(null, null, "")
        assertTrue(itemMatches(item("a", 1000), lists, all))
        assertFalse(itemMatches(item("a", 1000, private = true), lists, all))
        assertFalse(itemMatches(item("a", 1000, status = Status.PURCHASED), lists, all))
        assertFalse(itemMatches(item("a", 6000), lists, GiftLinkOptions(null, 50, "")))
        assertTrue(itemMatches(item("a", 5000), lists, GiftLinkOptions(null, 50, "")))
        assertFalse(itemMatches(item("a", 1000, list = "l1"), lists, GiftLinkOptions(listOf("big-stuff"), null, "")))
        assertEquals("Kitchen and Big stuff · under $50", describeGiftLink(GiftLinkOptions(listOf("kitchen", "big-stuff"), 50, ""), lists, "USD"))
    }

    @Test fun slugsAndKeys() {
        assertEquals("big-stuff", SomedayRepository.slugify("Big  Stuff!"))
        assertTrue(Regex("^[a-z0-9]{12}$").matches(SomedayRepository.newShareKey()))
    }
}
