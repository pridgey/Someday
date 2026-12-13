package com.pridgey.someday.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.FormatListNumbered
import androidx.compose.material.icons.outlined.ReceiptLong
import androidx.compose.material.icons.outlined.Savings
import androidx.compose.material.icons.outlined.Speed
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.pridgey.someday.data.AppData
import com.pridgey.someday.data.Saving
import com.pridgey.someday.data.Strategy
import com.pridgey.someday.data.addMonths
import com.pridgey.someday.data.buildPlan
import com.pridgey.someday.data.currencySymbol
import com.pridgey.someday.data.currentMonthKey
import com.pridgey.someday.data.formatMoney
import com.pridgey.someday.data.formatMonth
import com.pridgey.someday.data.parseMoney
import com.pridgey.someday.data.plural
import com.pridgey.someday.data.requiredMonthlyForFinish
import com.pridgey.someday.data.toMajorUnits
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.launch

/** Plan and ledger for the things you're saving for (the web's /app/savings). */
@OptIn(ExperimentalLayoutApi::class, androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
fun SavingsScreen(data: AppData, padding: PaddingValues, wide: Boolean) {
    val actions = LocalActions.current
    val settings = data.settings
    val currency = settings.currency
    var budgetDraft by rememberSaveable { mutableStateOf(toMajorUnits(settings.monthlyBudget)) }
    LaunchedEffect(settings.monthlyBudget) { if (parseMoney(budgetDraft) != settings.monthlyBudget) budgetDraft = toMajorUnits(settings.monthlyBudget) }
    val budget = parseMoney(budgetDraft)
    val plan = remember(data, budget) { buildPlan(data.items, data.savings, budget, settings.strategy) }
    var finishMonth by rememberSaveable { mutableStateOf(addMonths(currentMonthKey(), 12)) }
    var finishMenu by remember { mutableStateOf(false) }
    val focus = LocalFocusManager.current
    val refreshing by actions.repo.refreshing.collectAsState()
    val scope = rememberCoroutineScope()
    val savingFor = data.items.filter { it.isSavingFor }

    fun commitBudget(amount: Long = parseMoney(budgetDraft)) {
        budgetDraft = toMajorUnits(amount)
        if (amount != settings.monthlyBudget) actions.run { actions.repo.updateSettings(settings.copy(monthlyBudget = amount)) }
    }

    PullToRefreshBox(isRefreshing = refreshing, onRefresh = { scope.launch { actions.repo.refresh() } }, modifier = Modifier.fillMaxSize()) {
        LazyColumn(contentPadding = pagePadding(padding, wide), verticalArrangement = Arrangement.spacedBy(18.dp)) {
            item {
                Row(verticalAlignment = Alignment.Bottom) {
                    PageHeader("Savings", "Turn wanting into", "a when.", "For the things you’re saving for. Choose a monthly amount and Someday does the quiet math.", Modifier.weight(1f))
                }
            }

            if (savingFor.isEmpty()) {
                item {
                    EmptyState(
                        Icons.Outlined.Savings,
                        "Nothing you’re saving for yet.",
                        "Most wants can wait for a birthday. For the ones you’ll buy yourself, switch on “Saving for this” and they’ll get a monthly plan here.",
                    ) {
                        Button(onClick = { actions.openList(null) }, colors = ButtonDefaults.buttonColors(containerColor = Palette.Forest)) { Text("Choose from your wants") }
                    }
                }
                if (data.savings.isNotEmpty()) item { Ledger(data) }
                return@LazyColumn
            }

            item {
                val rhythm = @Composable { mod: Modifier ->
                    SomedayCard(mod, padding = 22.dp) {
                        MiniLabel("Your monthly rhythm", icon = Icons.Outlined.Speed)
                        Spacer(Modifier.height(10.dp))
                        Text("I can set aside", style = MaterialTheme.typography.headlineMedium)
                        OutlinedTextField(
                            value = budgetDraft,
                            onValueChange = { budgetDraft = it.filter { c -> c.isDigit() || c == '.' } },
                            prefix = { Text(currencySymbol(currency), fontFamily = Serif, fontSize = 30.sp) },
                            suffix = { Text("each month", color = Palette.Muted) },
                            textStyle = MaterialTheme.typography.displaySmall,
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal, imeAction = ImeAction.Done),
                            keyboardActions = KeyboardActions(onDone = { focus.clearFocus() }),
                            modifier = Modifier.fillMaxWidth().padding(top = 6.dp).onFocusChanged { if (!it.isFocused) commitBudget() },
                        )
                        Spacer(Modifier.height(10.dp))
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf(10000L, 25000L, 50000L, 100000L).forEach { amount ->
                                val selected = budget == amount
                                Surface(
                                    onClick = { focus.clearFocus(); commitBudget(amount) },
                                    shape = CircleShape,
                                    color = if (selected) Palette.Forest else Palette.CardBright,
                                    border = BorderStroke(1.dp, Palette.Line),
                                ) {
                                    Text(formatMoney(amount, currency), color = if (selected) Palette.OnForest else Palette.Ink, modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp), style = MaterialTheme.typography.labelLarge)
                                }
                            }
                        }
                        Spacer(Modifier.height(20.dp))
                        MiniLabel("How should we dole it out?")
                        Spacer(Modifier.height(10.dp))
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Strategy.entries.forEach { s ->
                                val selected = settings.strategy == s
                                Surface(
                                    onClick = { if (!selected) actions.run { actions.repo.updateSettings(settings.copy(strategy = s, monthlyBudget = budget)) } },
                                    shape = MaterialTheme.shapes.medium,
                                    color = if (selected) Palette.LimeSoft else Palette.CardBright,
                                    border = BorderStroke(1.dp, if (selected) Palette.Forest else Palette.Line),
                                ) {
                                    Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Column(Modifier.weight(1f)) {
                                            Text(s.title, style = MaterialTheme.typography.titleSmall)
                                            Text(s.description, style = MaterialTheme.typography.bodySmall, color = Palette.Muted)
                                        }
                                        if (selected) Icon(Icons.Outlined.Check, null, tint = Palette.Forest)
                                    }
                                }
                            }
                        }
                    }
                }
                val outlook = @Composable { mod: Modifier ->
                    Surface(mod, shape = MaterialTheme.shapes.extraLarge, color = Palette.Forest) {
                        Column(Modifier.padding(24.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                MiniLabel("The outlook", color = Palette.OnForest.copy(alpha = 0.65f), modifier = Modifier.weight(1f))
                                ProgressRing(if (plan.totalCost > 0) plan.totalSaved.toFloat() / plan.totalCost else 0f, Modifier.size(76.dp))
                            }
                            Spacer(Modifier.height(12.dp))
                            Text(
                                when {
                                    budget <= 0 -> "A plan begins with a number."
                                    plan.allFunded && plan.completionMonth != null -> "Covered by ${formatMonth(plan.completionMonth, long = true)}."
                                    plan.focusItem != null -> "${plan.focusItem.item.name} first."
                                    else -> "One month at a time."
                                },
                                fontFamily = Serif, fontSize = 34.sp, lineHeight = 36.sp, color = Palette.OnForest,
                            )
                            Spacer(Modifier.height(8.dp))
                            Text(
                                when {
                                    budget <= 0 -> "Add a monthly amount and the road ahead fills in."
                                    plan.allFunded -> "At ${formatMoney(budget, currency)} a month, everything you’re saving for has a home."
                                    else -> "At this pace the plan keeps rolling. A little more each month brings the finish line closer."
                                },
                                color = Palette.OnForest.copy(alpha = 0.75f), style = MaterialTheme.typography.bodyMedium,
                            )
                            Spacer(Modifier.height(18.dp))
                            HorizontalDivider(color = Palette.OnForest.copy(alpha = 0.15f))
                            Spacer(Modifier.height(14.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                                KeyValue("To save", formatMoney(plan.totalRemaining, currency), Modifier.weight(1f), light = true)
                                KeyValue("Saving for", plan.activeItems.size.toString(), Modifier.weight(1f), light = true)
                                KeyValue("Ready now", plan.readyItems.size.toString(), Modifier.weight(1f), light = true)
                            }
                            if (plan.monthlyRequiredByTargets > 0) {
                                Spacer(Modifier.height(16.dp))
                                val unmet = plan.activeItems.any { !it.readyNow && it.item.targetMonth != null && it.onTrack != true }
                                Surface(color = Palette.OnForest.copy(alpha = 0.08f), shape = MaterialTheme.shapes.medium) {
                                    Column(Modifier.fillMaxWidth().padding(14.dp)) {
                                        Text(
                                            when {
                                                !plan.targetsAchievable -> "A target date has passed."
                                                !unmet -> "Every target is covered."
                                                else -> "Targets need ${formatMoney(plan.monthlyRequiredByTargets, currency)}/mo."
                                            },
                                            color = Palette.Lime, style = MaterialTheme.typography.titleSmall,
                                        )
                                        Text(
                                            when {
                                                !plan.targetsAchievable -> "Move the past-due target or mark that thing bought to make the date math work again."
                                                !unmet -> "Your monthly rhythm is enough to meet every date you set."
                                                budget < plan.monthlyRequiredByTargets -> "${formatMoney(plan.monthlyRequiredByTargets - budget, currency)} more per month would close the gap."
                                                else -> "Some targets still need a closer look at the funding order."
                                            },
                                            color = Palette.OnForest.copy(alpha = 0.75f), style = MaterialTheme.typography.bodySmall,
                                        )
                                        if (plan.targetsAchievable && plan.monthlyRequiredByTargets > budget) {
                                            TextButton(onClick = { commitBudget(plan.monthlyRequiredByTargets) }) {
                                                Text("Use ${formatMoney(plan.monthlyRequiredByTargets, currency)}/mo", color = Palette.Lime)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                if (wide) {
                    Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                        rhythm(Modifier.weight(1.2f))
                        outlook(Modifier.weight(1f))
                    }
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(18.dp)) {
                        rhythm(Modifier.fillMaxWidth())
                        outlook(Modifier.fillMaxWidth())
                    }
                }
            }

            item {
                val solver = requiredMonthlyForFinish(plan.totalRemaining, finishMonth)
                Surface(shape = MaterialTheme.shapes.large, color = Palette.LimeSoft, border = BorderStroke(1.dp, Palette.Line)) {
                    Column(Modifier.fillMaxWidth().padding(20.dp)) {
                        MiniLabel("Work backwards", icon = Icons.Outlined.CalendarMonth)
                        Spacer(Modifier.height(6.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text("Have it all by ", style = MaterialTheme.typography.headlineSmall)
                            Box {
                                TextButton(onClick = { finishMenu = true }) {
                                    Text(formatMonth(finishMonth, long = true), fontFamily = Serif, fontSize = 22.sp, color = Palette.ForestLight)
                                }
                                DropdownMenu(finishMenu, { finishMenu = false }) {
                                    (1..60).map { addMonths(currentMonthKey(), it) }.forEach { m ->
                                        DropdownMenuItem({ Text(formatMonth(m, long = true)) }, { finishMonth = m; finishMenu = false })
                                    }
                                }
                            }
                        }
                        Text(
                            when {
                                plan.totalRemaining <= 0 -> "You’re already there. Nothing left to fund."
                                solver > budget -> "That would take ${formatMoney(solver, currency)} each month — ${formatMoney(solver - budget, currency)} more than your current rhythm."
                                else -> "That would take ${formatMoney(solver, currency)} each month — ${formatMoney(budget - solver, currency)} less than now, leaving a little breathing room."
                            },
                            color = Palette.InkSoft, style = MaterialTheme.typography.bodyMedium,
                        )
                        if (plan.totalRemaining > 0) {
                            Spacer(Modifier.height(10.dp))
                            Button(onClick = { commitBudget(solver) }, colors = ButtonDefaults.buttonColors(containerColor = Palette.Forest)) {
                                Text("Use ${formatMoney(solver, currency)}/mo")
                            }
                        }
                    }
                }
            }

            item {
                val order = @Composable { mod: Modifier ->
                    SomedayCard(mod) {
                        SectionTitle("Funding order", icon = Icons.Outlined.FormatListNumbered) {
                            Text("${plan.activeItems.size} saving for", color = Palette.Muted, style = MaterialTheme.typography.bodySmall)
                        }
                        Spacer(Modifier.height(6.dp))
                        plan.activeItems.forEachIndexed { index, entry ->
                            if (index > 0) HorizontalDivider(color = Palette.Line)
                            Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    if (entry.readyNow) "✓" else "%02d".format(index + 1),
                                    fontFamily = Serif, fontSize = 15.sp, color = Palette.Muted, modifier = Modifier.width(28.dp),
                                )
                                Thumb(actions.repo.imageUrl(entry.item), entry.item.category, 34.dp)
                                Spacer(Modifier.width(12.dp))
                                Column(Modifier.weight(1f)) {
                                    Text(entry.item.name, style = MaterialTheme.typography.bodyMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text(
                                        (when {
                                            entry.readyNow -> "Ready to buy"
                                            entry.fundedMonth != null -> formatMonth(entry.fundedMonth)
                                            else -> "Beyond this plan"
                                        }) + (entry.item.targetMonth?.takeIf { !entry.readyNow }?.let { " · target ${formatMonth(it)}" } ?: ""),
                                        color = if (entry.onTrack == false) Palette.OrangeInk else Palette.Muted, style = MaterialTheme.typography.bodySmall,
                                    )
                                }
                                Column(horizontalAlignment = Alignment.End) {
                                    Text(formatMoney(entry.remainingCents, currency), style = MaterialTheme.typography.labelLarge)
                                    Text(if (entry.readyNow) "saved" else "to go", color = Palette.Muted, style = MaterialTheme.typography.bodySmall)
                                }
                                if (!entry.readyNow) {
                                    IconButton(onClick = { actions.savingFor = entry.item.id }) {
                                        Icon(Icons.Outlined.Add, "Add savings for ${entry.item.name}", tint = Palette.Forest)
                                    }
                                }
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                        Row {
                            Text("Funded so far", color = Palette.Muted, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                            Text("${formatMoney(plan.totalSaved, currency)} of ${formatMoney(plan.totalCost, currency)}", style = MaterialTheme.typography.labelMedium)
                        }
                        Spacer(Modifier.height(6.dp))
                        SomedayProgress(plan.totalSaved, plan.totalCost)
                    }
                }
                val road = @Composable { mod: Modifier ->
                    SomedayCard(mod) {
                        SectionTitle("The road ahead", icon = Icons.Outlined.CalendarMonth) {
                            plan.completionMonth?.let { Pill("Done by ${formatMonth(it)}") }
                        }
                        Spacer(Modifier.height(8.dp))
                        if (plan.timeline.isEmpty()) {
                            Text(
                                if (budget <= 0) "Set a monthly amount above and everything you’re saving for will find its place in time."
                                else "Add a little more each month, or lower a price, to bring the first purchase into view.",
                                color = Palette.Muted, modifier = Modifier.padding(vertical = 8.dp),
                            )
                        }
                        plan.timeline.forEach { event ->
                            Row(Modifier.padding(vertical = 8.dp)) {
                                Column(Modifier.width(64.dp)) {
                                    Text(formatMonth(event.month).split(" ")[0].uppercase(), style = MaterialTheme.typography.labelSmall, color = Palette.Muted)
                                    Text(formatMonth(event.month).split(" ")[1], fontFamily = Serif, fontSize = 20.sp)
                                }
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    event.items.forEach { entry ->
                                        Surface(shape = MaterialTheme.shapes.medium, color = Palette.CardBright, border = BorderStroke(1.dp, Palette.Line)) {
                                            Row(Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                                Column(Modifier.weight(1f)) {
                                                    Text(entry.item.name, style = MaterialTheme.typography.bodyMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                                    Text(
                                                        when {
                                                            entry.readyNow -> "Already funded"
                                                            entry.monthsToFund != null -> plural(entry.monthsToFund!!, "month") + " of saving"
                                                            else -> "Funded"
                                                        },
                                                        color = Palette.Muted, style = MaterialTheme.typography.bodySmall,
                                                    )
                                                }
                                                Text(formatMoney(entry.item.price, currency), fontFamily = Serif, fontSize = 18.sp)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                if (wide) {
                    Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                        road(Modifier.weight(1.2f))
                        order(Modifier.weight(1f))
                    }
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(18.dp)) {
                        order(Modifier.fillMaxWidth())
                        road(Modifier.fillMaxWidth())
                    }
                }
            }

            item { Ledger(data) }
        }
    }
}

/** Every amount put aside, newest first, grouped by month. */
@Composable
private fun Ledger(data: AppData) {
    val actions = LocalActions.current
    val confirm = rememberConfirm()
    val currency = data.settings.currency
    val thisMonth = data.savings.filter { it.date.startsWith(currentMonthKey()) }.sumOf { it.amount }
    val groups = data.savings
        .sortedWith(compareByDescending<Saving> { it.date }.thenByDescending { it.created })
        .groupBy { it.date.take(7) }

    SomedayCard(Modifier.fillMaxWidth()) {
        SectionTitle("The savings ledger", icon = Icons.Outlined.ReceiptLong) {
            if (data.savings.isNotEmpty()) {
                Text("${formatMoney(thisMonth, currency)} this month · ${formatMoney(data.savings.sumOf { it.amount }, currency)} ever", color = Palette.Muted, style = MaterialTheme.typography.bodySmall)
            }
        }
        if (groups.isEmpty()) {
            Column(Modifier.fillMaxWidth().padding(vertical = 18.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text("No savings logged yet.", style = MaterialTheme.typography.titleLarge)
                Text("When you put money aside, write it down here. The small numbers are the whole point.", color = Palette.Muted, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(vertical = 6.dp))
                Button(onClick = { actions.savingFor = "" }, colors = ButtonDefaults.buttonColors(containerColor = Palette.Forest)) { Text("Add savings") }
            }
        }
        groups.forEach { (month, entries) ->
            Row(Modifier.fillMaxWidth().padding(top = 16.dp, bottom = 4.dp)) {
                Text(formatMonth(month, long = true).uppercase(), style = MaterialTheme.typography.labelSmall, color = Palette.Muted, modifier = Modifier.weight(1f))
                Text("+" + formatMoney(entries.sumOf { it.amount }, currency), style = MaterialTheme.typography.labelMedium, color = Palette.Forest)
            }
            HorizontalDivider(color = Palette.Line)
            entries.forEach { entry ->
                val item = data.items.firstOrNull { it.id == entry.itemId } ?: return@forEach
                val date = runCatching { LocalDate.parse(entry.date) }.getOrNull()
                Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.width(40.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(date?.dayOfMonth?.toString() ?: "", fontFamily = Serif, fontSize = 20.sp)
                        Text(date?.format(DateTimeFormatter.ofPattern("EEE", Locale.US))?.uppercase() ?: "", style = MaterialTheme.typography.labelSmall, color = Palette.Muted, fontSize = 8.sp)
                    }
                    Spacer(Modifier.width(10.dp))
                    CategoryBadge(item.category, 32.dp)
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(item.name, style = MaterialTheme.typography.bodyMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(entry.note.ifBlank { if (item.isOpen) item.category else "Bought" }, color = Palette.Muted, style = MaterialTheme.typography.bodySmall, maxLines = 1)
                    }
                    Text("+" + formatMoney(entry.amount, currency), fontFamily = Serif, fontSize = 19.sp)
                    IconButton(onClick = {
                        confirm.ask(
                            "Remove this contribution?",
                            "${formatMoney(entry.amount, currency)} from ${entry.date} will be removed. The money isn’t really gone, but this record will be.",
                            "Remove record",
                        ) { actions.run("Contribution removed.") { actions.repo.deleteSaving(entry.id) } }
                    }) { Icon(Icons.Outlined.Delete, "Delete ${formatMoney(entry.amount, currency)} for ${item.name}", tint = Palette.Muted, modifier = Modifier.size(18.dp)) }
                }
            }
        }
    }
    confirm.Render()
}

@Suppress("unused")
private val unusedClip = Modifier.clip(CircleShape).background(Palette.Paper)
