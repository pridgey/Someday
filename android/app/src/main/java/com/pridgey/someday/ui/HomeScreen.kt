package com.pridgey.someday.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.outlined.AccessTime
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.CardGiftcard
import androidx.compose.material.icons.outlined.Layers
import androidx.compose.material.icons.outlined.Savings
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pridgey.someday.data.AppData
import com.pridgey.someday.data.User
import com.pridgey.someday.data.buildPlan
import com.pridgey.someday.data.formatMoney
import com.pridgey.someday.data.formatMonth
import com.pridgey.someday.data.formatShortDate
import com.pridgey.someday.data.greeting
import com.pridgey.someday.data.plural
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.launch

@OptIn(ExperimentalLayoutApi::class, androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(data: AppData, user: User, padding: PaddingValues, wide: Boolean) {
    val actions = LocalActions.current
    val currency = data.settings.currency
    val plan = remember(data) { buildPlan(data.items, data.savings, data.settings.monthlyBudget, data.settings.strategy) }
    val savingFor = data.items.filter { it.isSavingFor }
    val recentlyAdded = data.items.filter { it.isOpen }.sortedByDescending { it.created }.take(5)
    val recentSavings = data.savings.sortedWith(compareByDescending<com.pridgey.someday.data.Saving> { it.date }.thenByDescending { it.created }).take(4)
    val refreshing by actions.repo.refreshing.collectAsState()
    val scope = rememberCoroutineScope()

    PullToRefreshBox(isRefreshing = refreshing, onRefresh = { scope.launch { actions.repo.refresh() } }, modifier = Modifier.fillMaxSize()) {
        LazyColumn(contentPadding = pagePadding(padding, wide), verticalArrangement = Arrangement.spacedBy(22.dp)) {
            item {
                PageHeader(
                    eyebrow = LocalDate.now().format(DateTimeFormatter.ofPattern("EEEE, MMMM d", Locale.US)),
                    title = greeting() + if (user.name.isNotBlank()) ", ${user.name.trim().split(" ").first()}." else ".",
                    description = "Everything you want, and a slow, steady route to the big ones.",
                )
            }

            if (data.items.isEmpty()) {
                item { WelcomeCard() }
                return@LazyColumn
            }

            item {
                if (savingFor.isNotEmpty()) {
                    val fraction = if (plan.totalCost > 0) plan.totalSaved.toFloat() / plan.totalCost else 0f
                    Surface(
                        onClick = { actions.go(Tab.SAVINGS) },
                        shape = MaterialTheme.shapes.extraLarge,
                        color = Palette.Forest,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Box(
                            Modifier.background(Brush.linearGradient(listOf(Palette.ForestLight, Palette.Forest, Palette.ForestDeep))).padding(24.dp),
                        ) {
                            Column {
                                MiniLabel("Your someday fund", color = Palette.OnForest.copy(alpha = 0.7f))
                                Text(formatMoney(plan.totalSaved, currency), fontFamily = Serif, fontSize = 56.sp, lineHeight = 64.sp, modifier = Modifier.padding(top = 6.dp), color = Palette.OnForest)
                                Text(
                                    "set aside for ${plural(savingFor.size, "thing")} · ${formatMoney(plan.totalCost, currency)} total",
                                    color = Palette.OnForest.copy(alpha = 0.75f), style = MaterialTheme.typography.bodySmall,
                                )
                                Spacer(Modifier.height(16.dp))
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    SomedayProgress(plan.totalSaved, plan.totalCost, Modifier.weight(1f), track = Palette.OnForest.copy(alpha = 0.15f), fill = Palette.Lime)
                                    Spacer(Modifier.width(10.dp))
                                    Text("${(fraction * 100).toInt()}%", color = Palette.Lime, style = MaterialTheme.typography.labelMedium)
                                }
                                Spacer(Modifier.height(18.dp))
                                Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                                    KeyValue("Still to save", formatMoney(plan.totalRemaining, currency), Modifier.weight(1f), light = true)
                                    KeyValue("Ready to buy", plan.readyItems.size.toString(), Modifier.weight(1f), light = true)
                                    KeyValue("Monthly", formatMoney(data.settings.monthlyBudget, currency), Modifier.weight(1f), light = true)
                                }
                                Spacer(Modifier.height(14.dp))
                                Text(
                                    when {
                                        data.settings.monthlyBudget <= 0 -> "Set a monthly amount and Someday turns this into a loose plan."
                                        plan.allFunded && plan.completionMonth != null -> "At this pace, everything you’re saving for is covered by ${formatMonth(plan.completionMonth)}."
                                        plan.focusItem != null -> "${plan.focusItem.item.name} is first in line."
                                        else -> "One month at a time."
                                    },
                                    color = Palette.OnForest.copy(alpha = 0.85f), style = MaterialTheme.typography.bodyMedium,
                                )
                                Spacer(Modifier.height(14.dp))
                                Button(
                                    onClick = { actions.savingFor = "" },
                                    colors = ButtonDefaults.buttonColors(containerColor = Palette.Lime, contentColor = Palette.Forest),
                                ) {
                                    Icon(Icons.Outlined.Savings, null, Modifier.size(18.dp))
                                    Spacer(Modifier.width(8.dp))
                                    Text("Add savings")
                                }
                            }
                        }
                    }
                } else {
                    SomedayCard(Modifier.fillMaxWidth()) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Outlined.Savings, null, tint = Palette.Forest)
                            Spacer(Modifier.width(14.dp))
                            Column(Modifier.weight(1f)) {
                                Text("Saving up for something yourself?", style = MaterialTheme.typography.titleLarge)
                                Text("Switch on “Saving for this” on any want and it gets a monthly plan.", color = Palette.Muted, style = MaterialTheme.typography.bodySmall)
                            }
                        }
                        TextButton(onClick = { actions.openList(null) }) { Text("Choose one") }
                    }
                }
            }

            item {
                SectionTitle("Your lists", icon = Icons.Outlined.Layers) {
                    TextButton(onClick = { actions.openList(null) }) { Text("All wants") }
                }
                Spacer(Modifier.height(4.dp))
                val columns = if (wide) 4 else 2
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    maxItemsInEachRow = columns,
                ) {
                    data.lists.forEach { list ->
                        val open = data.items.filter { it.listId == list.id && it.isOpen }
                        ListTile(Modifier.weight(1f), onClick = { actions.openList(list.id) }) {
                            Row(Modifier.height(40.dp), horizontalArrangement = Arrangement.spacedBy((-8).dp)) {
                                open.take(3).forEach { item -> Thumb(actions.repo.imageUrl(item), item.category, 36.dp) }
                            }
                            Spacer(Modifier.height(16.dp))
                            Text(list.name, style = MaterialTheme.typography.titleLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(
                                if (open.isEmpty()) "Nothing yet" else "${plural(open.size, "want")} · ${formatMoney(open.sumOf { it.price }, currency)}",
                                color = Palette.Muted, style = MaterialTheme.typography.bodySmall,
                            )
                        }
                    }
                    ListTile(Modifier.weight(1f), dashed = true, onClick = { actions.giftLinkOpen = true }) {
                        Icon(Icons.Outlined.CardGiftcard, null, tint = Palette.Orange)
                        Spacer(Modifier.height(20.dp))
                        Text("Make a gift link", style = MaterialTheme.typography.titleLarge)
                        Text("For birthdays, holidays, “what do you want?”", color = Palette.Muted, style = MaterialTheme.typography.bodySmall)
                    }
                    // Keep the last row's tiles the same width as the others.
                    repeat((columns - (data.lists.size + 1) % columns) % columns) { Spacer(Modifier.weight(1f)) }
                }
            }

            item {
                val recent = @Composable { mod: Modifier ->
                    SomedayCard(mod) {
                        MiniLabel("Recently added", icon = Icons.Outlined.AccessTime)
                        Spacer(Modifier.height(6.dp))
                        if (recentlyAdded.isEmpty()) {
                            Text("Everything on your list has been bought or gifted.", color = Palette.Muted, modifier = Modifier.padding(vertical = 10.dp))
                        }
                        recentlyAdded.forEachIndexed { i, item ->
                            if (i > 0) HorizontalDivider(color = Palette.Line)
                            Row(
                                Modifier.fillMaxWidth().clickable { actions.editor = EditorTarget.Existing(item.id) }.padding(vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Thumb(actions.repo.imageUrl(item), item.category, 34.dp)
                                Spacer(Modifier.width(12.dp))
                                Column(Modifier.weight(1f)) {
                                    Text(item.name, style = MaterialTheme.typography.bodyMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text(data.lists.firstOrNull { it.id == item.listId }?.name.orEmpty(), color = Palette.Muted, style = MaterialTheme.typography.bodySmall)
                                }
                                Text(formatMoney(item.price, currency), style = MaterialTheme.typography.labelLarge)
                            }
                        }
                    }
                }
                val wins = @Composable { mod: Modifier ->
                    SomedayCard(mod) {
                        SectionTitle("Recent little wins", icon = Icons.Outlined.AutoAwesome) {
                            if (recentSavings.isNotEmpty()) {
                                TextButton(onClick = { actions.go(Tab.SAVINGS) }) {
                                    Text("Ledger")
                                    Icon(Icons.AutoMirrored.Outlined.ArrowForward, null, Modifier.size(14.dp))
                                }
                            }
                        }
                        if (recentSavings.isEmpty()) {
                            Text(
                                if (savingFor.isNotEmpty()) "A first contribution is a lovely place to start." else "Money you put aside for things will show up here.",
                                color = Palette.Muted, modifier = Modifier.padding(vertical = 10.dp),
                            )
                        }
                        recentSavings.forEach { entry ->
                            val item = data.items.firstOrNull { it.id == entry.itemId } ?: return@forEach
                            Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                                CategoryBadge(item.category, 32.dp)
                                Spacer(Modifier.width(12.dp))
                                Column(Modifier.weight(1f)) {
                                    Text(item.name, style = MaterialTheme.typography.bodyMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text(formatShortDate(entry.date) + if (entry.note.isNotBlank()) " · ${entry.note}" else "", color = Palette.Muted, style = MaterialTheme.typography.bodySmall)
                                }
                                Text("+" + formatMoney(entry.amount, currency), fontFamily = Serif, fontSize = 20.sp)
                            }
                        }
                    }
                }
                if (wide) {
                    Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                        recent(Modifier.weight(1.3f))
                        wins(Modifier.weight(1f))
                    }
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(18.dp)) {
                        recent(Modifier.fillMaxWidth())
                        wins(Modifier.fillMaxWidth())
                    }
                }
            }
        }
    }
}

@Composable
private fun ListTile(modifier: Modifier, dashed: Boolean = false, onClick: () -> Unit, content: @Composable () -> Unit) {
    Surface(
        onClick = onClick,
        modifier = modifier.heightIn(min = 138.dp),
        shape = MaterialTheme.shapes.large,
        color = if (dashed) Palette.Paper else Palette.Card,
        border = BorderStroke(1.dp, if (dashed) Palette.LineStrong else Palette.Line),
    ) {
        Column(Modifier.padding(16.dp)) { content() }
    }
}

@Composable
private fun WelcomeCard() {
    val actions = LocalActions.current
    SomedayCard(Modifier.fillMaxWidth().widthIn(max = 640.dp), padding = 24.dp) {
        Text("Make room for the things you actually want.", style = MaterialTheme.typography.headlineMedium)
        Spacer(Modifier.height(16.dp))
        listOf(
            "List the things" to "Big or small, in lists of your own. Add where to buy them while you’re at it.",
            "Send a gift link" to "Pick lists and a price limit. People can say what they’re getting — you won’t see.",
            "Save for the big ones" to "Name a monthly amount and watch the things you’re buying yourself get closer.",
        ).forEachIndexed { i, (title, body) ->
            Row(Modifier.padding(vertical = 8.dp)) {
                Box(Modifier.size(30.dp).clip(RoundedCornerShape(9.dp)).background(Palette.LimeSoft), contentAlignment = Alignment.Center) {
                    Text("0${i + 1}", style = MaterialTheme.typography.labelMedium, color = Palette.Forest)
                }
                Spacer(Modifier.width(12.dp))
                Column {
                    Text(title, style = MaterialTheme.typography.titleMedium)
                    Text(body, color = Palette.InkSoft, style = MaterialTheme.typography.bodySmall)
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        Button(onClick = { actions.editor = EditorTarget.New(null) }, colors = ButtonDefaults.buttonColors(containerColor = Palette.Forest)) {
            Text("Add your first thing")
        }
        OutlinedButton(onClick = { actions.giftLinkOpen = true }, modifier = Modifier.padding(top = 4.dp)) { Text("See how gift links work") }
    }
}
