package com.pridgey.someday.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.pridgey.someday.data.AppData
import com.pridgey.someday.data.GiftLinkOptions
import com.pridgey.someday.data.PB_URL
import com.pridgey.someday.data.TITLE_MAX
import com.pridgey.someday.data.User
import com.pridgey.someday.data.currencySymbol
import com.pridgey.someday.data.describeGiftLink
import com.pridgey.someday.data.giftLinkUrl
import com.pridgey.someday.data.itemMatches

/** Where gift links open: the web app, served by the same PocketHost instance. */
const val WEB_ORIGIN = PB_URL

/**
 * Build a gift link: which lists, a price limit, a title. Like the web wizard it never shows
 * which items made it in, so there's no spoiler to see; only whether anything matches.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun GiftLinkScreen(data: AppData, user: User, padding: PaddingValues, onClose: () -> Unit) {
    val context = LocalContext.current
    var allLists by rememberSaveable { mutableStateOf(true) }
    val chosen = remember { mutableStateListOf<String>().apply { addAll(data.lists.map { it.slug }) } }
    var max by rememberSaveable { mutableStateOf("") }
    var title by rememberSaveable { mutableStateOf("") }
    var copied by remember { mutableStateOf(false) }
    val currency = data.settings.currency

    val options = GiftLinkOptions(
        lists = if (allLists) null else data.lists.map { it.slug }.filter { it in chosen },
        max = max.toIntOrNull()?.takeIf { it > 0 },
        title = title,
    )
    val url = giftLinkUrl(WEB_ORIGIN, user.shareKey, options)
    val anything = data.items.any { itemMatches(it, data.lists, options) }
    val noLists = !allLists && options.lists.isNullOrEmpty()

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(top = padding.calculateTopPadding(), bottom = padding.calculateBottomPadding() + 32.dp)
            .padding(horizontal = 20.dp, vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Column(Modifier.widthIn(max = 640.dp).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(20.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onClose) { Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Back") }
                Spacer(Modifier.width(4.dp))
                MiniLabel("Gift link")
            }
            PageHeader("For birthdays and holidays", "Make a", "gift link.", "Choose what it covers. People who open it see your wants and can say they’re getting something — you won’t see what.")

            Step("1", "Which lists?") {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Chip("All my lists", allLists) { allLists = true }
                    data.lists.forEach { list ->
                        Chip(list.name, !allLists && list.slug in chosen) {
                            if (allLists) {
                                allLists = false
                                chosen.clear()
                                chosen.add(list.slug)
                            } else if (list.slug in chosen) chosen.remove(list.slug) else chosen.add(list.slug)
                        }
                    }
                }
                Text(
                    if (allLists) "Includes lists you make later." else "Only the lists you pick.",
                    color = Palette.Muted, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 8.dp),
                )
            }

            Step("2", "Price limit?") {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Chip("Any price", max.isEmpty()) { max = "" }
                    listOf("25", "50", "100", "250").forEach { v -> Chip("Under ${currencySymbol(currency)}$v", max == v) { max = v } }
                }
                OutlinedTextField(
                    value = max, onValueChange = { max = it.filter(Char::isDigit).take(6) },
                    label = { Text("Or your own limit") }, prefix = { Text(currencySymbol(currency)) }, singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier.padding(top = 10.dp),
                )
            }

            Step("3", "Give it a title", optional = true) {
                OutlinedTextField(
                    value = title, onValueChange = { title = it.take(TITLE_MAX) },
                    placeholder = { Text("Birthday 2027, Christmas…") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
                )
            }

            Surface(shape = MaterialTheme.shapes.extraLarge, color = Palette.Forest) {
                Column(Modifier.padding(22.dp)) {
                    MiniLabel("Your link", color = Palette.OnForest.copy(alpha = 0.65f))
                    Spacer(Modifier.height(8.dp))
                    Text(describeGiftLink(options, data.lists, currency), color = Palette.OnForest, style = MaterialTheme.typography.titleLarge)
                    Spacer(Modifier.height(6.dp))
                    Text(url, color = Palette.Lime, style = MaterialTheme.typography.bodySmall)
                    Spacer(Modifier.height(12.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Outlined.Lock, null, Modifier.size(14.dp), tint = Palette.OnForest.copy(alpha = 0.7f))
                        Spacer(Modifier.width(6.dp))
                        Text(
                            when {
                                noLists -> "Pick at least one list."
                                anything -> "Something on your list fits. We won’t say what — no spoilers."
                                else -> "Nothing fits these choices yet. People would see an empty page."
                            },
                            color = Palette.OnForest.copy(alpha = 0.8f), style = MaterialTheme.typography.bodySmall,
                        )
                    }
                    Spacer(Modifier.height(16.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = { share(context, url, options.title) }, enabled = !noLists,
                            colors = ButtonDefaults.buttonColors(containerColor = Palette.Lime, contentColor = Palette.Forest),
                        ) {
                            Icon(Icons.Outlined.Share, null, Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Share")
                        }
                        OutlinedButton(
                            onClick = { copy(context, url); copied = true }, enabled = !noLists,
                            border = BorderStroke(1.dp, Palette.OnForest.copy(alpha = 0.3f)),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = Palette.OnForest),
                        ) {
                            Icon(if (copied) Icons.Outlined.Check else Icons.Outlined.ContentCopy, null, Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Text(if (copied) "Copied" else "Copy link")
                        }
                    }
                }
            }
            Text(
                "Private items never appear. Links keep working until you reset them in Settings. Claims are hidden from you so gifts stay a surprise.",
                color = Palette.Muted, style = MaterialTheme.typography.bodySmall,
            )
            TextButton(onClick = onClose) { Text("Done") }
        }
    }
}

@Composable
private fun Step(number: String, title: String, optional: Boolean = false, content: @Composable () -> Unit) {
    SomedayCard(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(number, fontFamily = Serif, color = Palette.Orange, style = MaterialTheme.typography.headlineSmall)
            Spacer(Modifier.width(10.dp))
            Text(title, style = MaterialTheme.typography.titleLarge)
            if (optional) {
                Spacer(Modifier.width(8.dp))
                Text("optional", color = Palette.Muted, style = MaterialTheme.typography.bodySmall)
            }
        }
        Spacer(Modifier.height(12.dp))
        content()
    }
}

@Composable
private fun Chip(label: String, selected: Boolean, onClick: () -> Unit) {
    FilterChip(
        selected = selected, onClick = onClick, label = { Text(label) },
        leadingIcon = if (selected) ({ Icon(Icons.Outlined.Check, null, Modifier.size(16.dp)) }) else null,
        colors = FilterChipDefaults.filterChipColors(selectedContainerColor = Palette.LimeSoft, containerColor = Palette.CardBright),
    )
}

private fun copy(context: Context, url: String) {
    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    clipboard.setPrimaryClip(ClipData.newPlainText("Gift link", url))
}

private fun share(context: Context, url: String, title: String) {
    val intent = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(Intent.EXTRA_TEXT, url)
        if (title.isNotBlank()) putExtra(Intent.EXTRA_SUBJECT, title.trim())
    }
    context.startActivity(Intent.createChooser(intent, "Share gift link").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}
