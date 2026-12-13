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
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.staggeredgrid.LazyVerticalStaggeredGrid
import androidx.compose.foundation.lazy.staggeredgrid.StaggeredGridCells
import androidx.compose.foundation.lazy.staggeredgrid.StaggeredGridItemSpan
import androidx.compose.foundation.lazy.staggeredgrid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.DriveFileMove
import androidx.compose.material.icons.automirrored.outlined.Sort
import androidx.compose.material.icons.automirrored.outlined.Undo
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.CardGiftcard
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.DriveFileRenameOutline
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.MoreHoriz
import androidx.compose.material.icons.outlined.MoreVert
import androidx.compose.material.icons.outlined.Savings
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.ShoppingBag
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.SubcomposeAsyncImage
import com.pridgey.someday.data.AppData
import com.pridgey.someday.data.Item
import com.pridgey.someday.data.Priority
import com.pridgey.someday.data.Status
import com.pridgey.someday.data.WantList
import com.pridgey.someday.data.formatMoney
import com.pridgey.someday.data.formatMonth
import com.pridgey.someday.data.plural
import com.pridgey.someday.data.savingsForItem
import com.pridgey.someday.data.storeName
import kotlinx.coroutines.launch

private enum class WantsFilter(val label: String) { WANTED("Wanted"), SAVING("Saving for"), PRIVATE("Private"), GOT("Got it") }

private enum class WantsSort(val label: String) {
    NEWEST("Newest first"), PRICE_DESC("Price: high to low"), PRICE_ASC("Price: low to high"), PRIORITY("Most wanted"), TARGET("Target month")
}

@OptIn(ExperimentalLayoutApi::class, androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
fun WantsScreen(data: AppData, padding: PaddingValues, wide: Boolean) {
    val actions = LocalActions.current
    val list = data.lists.firstOrNull { it.id == actions.wantsList }
    // A deleted list falls back to everything.
    LaunchedEffect(actions.wantsList, list) { if (actions.wantsList != null && list == null) actions.wantsList = null }
    var filter by rememberSaveable { mutableStateOf(WantsFilter.WANTED) }
    var sort by rememberSaveable { mutableStateOf(WantsSort.NEWEST) }
    var query by rememberSaveable { mutableStateOf("") }
    var sortMenu by remember { mutableStateOf(false) }
    var listMenu by remember { mutableStateOf(false) }
    var newList by remember { mutableStateOf(false) }
    var renaming by remember { mutableStateOf<WantList?>(null) }
    var deleting by remember { mutableStateOf<WantList?>(null) }
    val confirm = rememberConfirm()
    val currency = data.settings.currency
    val refreshing by actions.repo.refreshing.collectAsState()
    val scope = rememberCoroutineScope()

    val scoped = data.items.filter { list == null || it.listId == list.id }
    val counts = mapOf(
        WantsFilter.WANTED to scoped.count { it.isOpen },
        WantsFilter.SAVING to scoped.count { it.isSavingFor },
        WantsFilter.PRIVATE to scoped.count { it.isOpen && it.private },
        WantsFilter.GOT to scoped.count { !it.isOpen },
    )
    val shown = scoped
        .filter {
            when (filter) {
                WantsFilter.WANTED -> it.isOpen
                WantsFilter.SAVING -> it.isSavingFor
                WantsFilter.PRIVATE -> it.isOpen && it.private
                WantsFilter.GOT -> !it.isOpen
            }
        }
        .filter { query.isBlank() || it.name.contains(query.trim(), true) || it.details.contains(query.trim(), true) || it.notes.contains(query.trim(), true) }
        .let { items ->
            when (sort) {
                WantsSort.NEWEST -> items.sortedByDescending { it.created }
                WantsSort.PRICE_DESC -> items.sortedByDescending { it.price }
                WantsSort.PRICE_ASC -> items.sortedBy { it.price }
                WantsSort.PRIORITY -> items.sortedWith(compareBy<Item> { it.priority.rank }.thenByDescending { it.created })
                WantsSort.TARGET -> items.sortedBy { it.targetMonth ?: "9999-12" }
            }
        }
    val openTotal = scoped.filter { it.isOpen }.sumOf { it.price }

    PullToRefreshBox(isRefreshing = refreshing, onRefresh = { scope.launch { actions.repo.refresh() } }, modifier = Modifier.fillMaxSize()) {
        LazyVerticalStaggeredGrid(
            columns = if (wide) StaggeredGridCells.Adaptive(300.dp) else StaggeredGridCells.Fixed(1),
            contentPadding = pagePadding(padding, wide),
            horizontalArrangement = Arrangement.spacedBy(16.dp),
            verticalItemSpacing = 16.dp,
            modifier = Modifier.fillMaxSize(),
        ) {
            item(span = StaggeredGridItemSpan.FullLine) {
                Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    Row(verticalAlignment = Alignment.Top) {
                        if (list != null) {
                            PageHeader("List", list.name, description = "${plural(counts.getValue(WantsFilter.WANTED), "thing")} you want in this list.", modifier = Modifier.weight(1f))
                            Box {
                                IconButton(onClick = { listMenu = true }) { Icon(Icons.Outlined.MoreVert, "List options") }
                                DropdownMenu(listMenu, { listMenu = false }) {
                                    DropdownMenuItem({ Text("Rename") }, { listMenu = false; renaming = list }, leadingIcon = { Icon(Icons.Outlined.DriveFileRenameOutline, null) })
                                    DropdownMenuItem({ Text("Delete list") }, { listMenu = false; deleting = list }, leadingIcon = { Icon(Icons.Outlined.Delete, null) })
                                }
                            }
                        } else {
                            PageHeader("Your wants", "Things worth", "waiting for.", "Everything you want, across all your lists.", Modifier.weight(1f))
                        }
                    }

                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        item { ListChip("All wants", null, list == null) { actions.wantsList = null } }
                        items(data.lists, key = { it.id }) { l ->
                            ListChip(l.name, data.items.count { it.listId == l.id && it.isOpen }, list?.id == l.id) { actions.wantsList = l.id }
                        }
                        item {
                            FilterChip(
                                selected = false, onClick = { newList = true },
                                label = { Text("New list") }, leadingIcon = { Icon(Icons.Outlined.Add, null, Modifier.size(16.dp)) },
                                shape = CircleShape,
                            )
                        }
                    }

                    Surface(shape = MaterialTheme.shapes.medium, color = Palette.LimeSoft.copy(alpha = 0.6f), border = BorderStroke(1.dp, Palette.Line)) {
                        Row(Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(formatMoney(openTotal, currency), fontFamily = Serif, fontSize = 28.sp, lineHeight = 32.sp)
                            Spacer(Modifier.width(8.dp))
                            Text("across ${plural(counts.getValue(WantsFilter.WANTED), "thing")}", color = Palette.Muted, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                            Text("${counts[WantsFilter.SAVING]} saving · ${counts[WantsFilter.GOT]} got", color = Palette.Muted, style = MaterialTheme.typography.bodySmall)
                        }
                    }

                    SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                        WantsFilter.entries.forEachIndexed { i, f ->
                            SegmentedButton(
                                selected = filter == f,
                                onClick = { filter = f },
                                shape = SegmentedButtonDefaults.itemShape(i, WantsFilter.entries.size),
                                icon = {},
                                colors = SegmentedButtonDefaults.colors(activeContainerColor = Palette.CardBright, inactiveContainerColor = Palette.PaperDeep, activeBorderColor = Palette.Line, inactiveBorderColor = Palette.Line),
                            ) {
                                Text("${f.label} ${counts.getValue(f).takeIf { it > 0 } ?: ""}".trim(), maxLines = 1, fontSize = 12.sp)
                            }
                        }
                    }

                    Row(verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(
                            value = query, onValueChange = { query = it },
                            placeholder = { Text("Search") }, singleLine = true,
                            leadingIcon = { Icon(Icons.Outlined.Search, null) },
                            shape = CircleShape,
                            colors = OutlinedTextFieldDefaults.colors(unfocusedContainerColor = Palette.CardBright, focusedContainerColor = Palette.CardBright, unfocusedBorderColor = Palette.Line),
                            modifier = Modifier.weight(1f),
                        )
                        Box {
                            IconButton(onClick = { sortMenu = true }) { Icon(Icons.AutoMirrored.Outlined.Sort, "Sort") }
                            DropdownMenu(sortMenu, { sortMenu = false }) {
                                WantsSort.entries.forEach { s ->
                                    DropdownMenuItem(
                                        text = { Text(s.label, color = if (s == sort) Palette.Forest else Palette.Ink) },
                                        onClick = { sort = s; sortMenu = false },
                                    )
                                }
                            }
                        }
                    }
                }
            }

            if (shown.isEmpty()) {
                item(span = StaggeredGridItemSpan.FullLine) {
                    EmptyState(
                        icon = Icons.Outlined.ShoppingBag,
                        title = when {
                            query.isNotBlank() -> "Nothing matches “${query.trim()}”."
                            filter == WantsFilter.GOT -> "Nothing bought yet."
                            filter == WantsFilter.SAVING -> "Not saving for anything here."
                            filter == WantsFilter.PRIVATE -> "Nothing private."
                            list != null -> "Nothing in ${list.name} yet."
                            else -> "Nothing on your list yet."
                        },
                        description = "Start with the thing you think about most. Add where to buy it and people with your gift link can get it for you.",
                    ) {
                        OutlinedButton(onClick = { actions.editor = EditorTarget.New(list?.id) }) { Text("Add something") }
                    }
                }
            }

            items(shown, key = { it.id }) { item ->
                ItemCard(
                    item = item,
                    data = data,
                    showList = list == null,
                    onMove = { to -> actions.run("Moved to ${data.lists.first { it.id == to }.name}.") { actions.repo.moveItem(item.id, to) } },
                    onRemove = {
                        confirm.ask("Remove ${item.name}?", "It and any savings logged for it will be deleted. This can’t be undone.", "Remove") {
                            actions.run("Removed ${item.name}.") { actions.repo.deleteItem(item.id) }
                        }
                    },
                )
            }
        }
    }

    confirm.Render()
    if (newList) {
        ListNameDialog(title = "New list", confirm = "Create list", initial = "", onDismiss = { newList = false }) { name ->
            actions.run("${name.trim()} is ready.", after = { if (it) newList = false }) {
                actions.wantsList = actions.repo.addList(name).id
            }
        }
    }
    renaming?.let { l ->
        ListNameDialog(title = "Rename list", confirm = "Rename", initial = l.name, onDismiss = { renaming = null }) { name ->
            actions.run("List renamed.", after = { if (it) renaming = null }) { actions.repo.renameList(l.id, name) }
        }
    }
    deleting?.let { l -> DeleteListDialog(l, data, onDismiss = { deleting = null }) }
}

@Composable
private fun ListChip(label: String, count: Int?, selected: Boolean, onClick: () -> Unit) {
    FilterChip(
        selected = selected,
        onClick = onClick,
        label = { Text(if (count != null && count > 0) "$label  $count" else label) },
        shape = CircleShape,
        colors = FilterChipDefaults.filterChipColors(
            selectedContainerColor = Palette.Forest, selectedLabelColor = Palette.OnForest,
            containerColor = Palette.CardBright,
        ),
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ItemCard(item: Item, data: AppData, showList: Boolean, onMove: (String) -> Unit, onRemove: () -> Unit) {
    val actions = LocalActions.current
    val openLink = rememberOpenLink()
    val currency = data.settings.currency
    var menu by remember { mutableStateOf(false) }
    val saved = savingsForItem(data.savings, item.id)
    val image = actions.repo.imageUrl(item, "800x0")
    var imageFailed by remember(image) { mutableStateOf(false) }
    val listName = data.lists.firstOrNull { it.id == item.listId }?.name.orEmpty()

    SomedayCard(Modifier.fillMaxWidth(), onClick = { actions.editor = EditorTarget.Existing(item.id) }, padding = 0.dp) {
        if (image != null && !imageFailed) {
            SubcomposeAsyncImage(
                model = image, contentDescription = null, contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxWidth().aspectRatio(16f / 10f).background(Palette.PaperDeep),
                error = { imageFailed = true },
            )
        }
        Column(Modifier.padding(18.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                CategoryBadge(item.category, 34.dp)
                Spacer(Modifier.width(10.dp))
                Text((if (showList) listName else item.category).uppercase(), style = MaterialTheme.typography.labelSmall, color = Palette.Muted, modifier = Modifier.weight(1f), maxLines = 1)
                when (item.status) {
                    Status.RECEIVED -> Pill("Gifted", background = Palette.OrangeSoft, color = Palette.OrangeInk)
                    Status.PURCHASED -> Pill("Bought")
                    Status.PLANNED -> if (item.priority == Priority.HIGH) Pill(item.priority.label, background = Palette.OrangeSoft, color = Palette.OrangeInk)
                        else Pill(item.priority.label)
                }
                Box {
                    IconButton(onClick = { menu = true }, modifier = Modifier.size(36.dp)) { Icon(Icons.Outlined.MoreHoriz, "More for ${item.name}") }
                    DropdownMenu(menu, { menu = false }) {
                        DropdownMenuItem({ Text("Edit details") }, { menu = false; actions.editor = EditorTarget.Existing(item.id) }, leadingIcon = { Icon(Icons.Outlined.Edit, null) })
                        if (item.isOpen) {
                            DropdownMenuItem({ Text("I bought it") }, {
                                menu = false
                                actions.run("Nice. ${item.name} is yours.") { actions.repo.setStatus(item.id, Status.PURCHASED) }
                            }, leadingIcon = { Icon(Icons.Outlined.ShoppingBag, null) })
                            DropdownMenuItem({ Text("I got it as a gift") }, {
                                menu = false
                                actions.run("Lucky you. ${item.name} is marked as a gift.") { actions.repo.setStatus(item.id, Status.RECEIVED) }
                            }, leadingIcon = { Icon(Icons.Outlined.CardGiftcard, null) })
                            DropdownMenuItem({ Text(if (item.saving) "Stop saving for it" else "Save for it") }, {
                                menu = false
                                actions.run(if (item.saving) "No longer saving for ${item.name}." else "Saving for ${item.name}.") { actions.repo.setSaving(item.id, !item.saving) }
                            }, leadingIcon = { Icon(Icons.Outlined.Savings, null) })
                        } else {
                            DropdownMenuItem({ Text("Move back to wants") }, {
                                menu = false
                                actions.run("${item.name} is back on your list.") { actions.repo.setStatus(item.id, Status.PLANNED) }
                            }, leadingIcon = { Icon(Icons.AutoMirrored.Outlined.Undo, null) })
                        }
                        val others = data.lists.filter { it.id != item.listId }
                        if (others.isNotEmpty()) {
                            HorizontalDivider(color = Palette.Line)
                            Text("MOVE TO", style = MaterialTheme.typography.labelSmall, color = Palette.Muted, modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp))
                            others.forEach { l ->
                                DropdownMenuItem({ Text(l.name) }, { menu = false; onMove(l.id) }, leadingIcon = { Icon(Icons.AutoMirrored.Outlined.DriveFileMove, null) })
                            }
                        }
                        HorizontalDivider(color = Palette.Line)
                        DropdownMenuItem({ Text("Remove", color = MaterialTheme.colorScheme.error) }, { menu = false; onRemove() }, leadingIcon = { Icon(Icons.Outlined.Delete, null, tint = MaterialTheme.colorScheme.error) })
                    }
                }
            }
            Spacer(Modifier.height(12.dp))
            Row(verticalAlignment = Alignment.Top) {
                Text(item.name, style = MaterialTheme.typography.headlineSmall, modifier = Modifier.weight(1f))
                Spacer(Modifier.width(10.dp))
                Text(formatMoney(item.price, currency), fontFamily = Serif, fontSize = 22.sp)
            }
            when {
                item.details.isNotBlank() -> Row(Modifier.padding(top = 6.dp)) {
                    Icon(Icons.Outlined.CardGiftcard, null, Modifier.size(14.dp).padding(top = 2.dp), tint = Palette.Orange)
                    Spacer(Modifier.width(6.dp))
                    Text(item.details, color = Palette.InkSoft, style = MaterialTheme.typography.bodySmall, maxLines = 3, overflow = TextOverflow.Ellipsis)
                }
                item.notes.isNotBlank() -> Text(item.notes, color = Palette.InkSoft, style = MaterialTheme.typography.bodySmall, maxLines = 3, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 6.dp))
            }
            val hasFlags = item.saving || item.private || item.links.isNotEmpty()
            if (hasFlags) {
                Spacer(Modifier.height(12.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    if (item.saving && item.isOpen) Pill("Saving", icon = Icons.Outlined.Savings)
                    if (item.targetMonth != null && item.saving && item.isOpen) Pill(formatMonth(item.targetMonth), background = Palette.PaperDeep, color = Palette.InkSoft)
                    if (item.private) Pill("Private", background = Palette.PaperDeep, color = Palette.InkSoft, icon = Icons.Outlined.Lock)
                    item.links.forEach { link -> StoreChip(storeName(link), onClick = { openLink(link) }) }
                }
            }
            if (item.isSavingFor) {
                Spacer(Modifier.height(14.dp))
                Row {
                    Text("${formatMoney(saved, currency)} saved", color = Palette.Muted, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                    Text("${if (item.price > 0) (saved * 100 / item.price).coerceAtMost(100) else 0}%", color = Palette.Muted, style = MaterialTheme.typography.bodySmall)
                }
                Spacer(Modifier.height(6.dp))
                SomedayProgress(saved, item.price)
            }
            Spacer(Modifier.height(12.dp))
            HorizontalDivider(color = Palette.Line)
            Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                when {
                    !item.isOpen -> {
                        Text(if (item.status == Status.RECEIVED) "Received ${com.pridgey.someday.data.formatDate(item.purchasedOn)}" else "Bought ${com.pridgey.someday.data.formatDate(item.purchasedOn)}", color = Palette.Muted, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                        TextButton(onClick = { actions.run("${item.name} is back on your list.") { actions.repo.setStatus(item.id, Status.PLANNED) } }) { Text("Move back") }
                    }
                    item.saving -> {
                        val left = (item.price - saved).coerceAtLeast(0)
                        TextButton(onClick = { actions.savingFor = item.id }) {
                            Icon(Icons.Outlined.Savings, null, Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Add savings")
                        }
                        Spacer(Modifier.weight(1f))
                        Text(if (left == 0L) "Ready to buy" else "${formatMoney(left, currency)} to go", color = Palette.Muted, style = MaterialTheme.typography.bodySmall)
                    }
                    else -> {
                        Text(if (item.private) "Only you can see this." else "Can appear on gift links.", color = Palette.Muted, style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                        TextButton(onClick = { actions.run("Saving for ${item.name}.") { actions.repo.setSaving(item.id, true) } }) {
                            Icon(Icons.Outlined.Savings, null, Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Save for it")
                        }
                    }
                }
            }
        }
    }
}

@Suppress("unused")
private val unusedShape = RoundedCornerShape(0.dp).also { Color.Unspecified; Modifier.clip(it) }
