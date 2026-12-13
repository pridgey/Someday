package com.pridgey.someday.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.AddPhotoAlternate
import androidx.compose.material.icons.outlined.CardGiftcard
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Link
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Savings
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage
import com.pridgey.someday.data.AppData
import com.pridgey.someday.data.CATEGORIES
import com.pridgey.someday.data.ImageChange
import com.pridgey.someday.data.ItemDraft
import com.pridgey.someday.data.Priority
import com.pridgey.someday.data.addMonths
import com.pridgey.someday.data.currencySymbol
import com.pridgey.someday.data.currentMonthKey
import com.pridgey.someday.data.formatMonth
import com.pridgey.someday.data.friendlyError
import com.pridgey.someday.data.normalizeLink
import com.pridgey.someday.data.parseMoney
import com.pridgey.someday.data.storeName
import com.pridgey.someday.data.toMajorUnits
import java.io.ByteArrayOutputStream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private const val NEW_LIST = "__new__"
private const val MAX_LINKS = 10

/** Add or edit an item: the same fields as the web app's item sheet. */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun ItemEditor(target: EditorTarget, data: AppData, onClose: () -> Unit) {
    val actions = LocalActions.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val existing = (target as? EditorTarget.Existing)?.let { t -> data.items.firstOrNull { it.id == t.itemId } }
    val defaultList = (target as? EditorTarget.New)?.listId?.takeIf { id -> data.lists.any { it.id == id } } ?: data.lists.firstOrNull()?.id
    val currency = data.settings.currency

    var name by remember { mutableStateOf(existing?.name.orEmpty()) }
    var price by remember { mutableStateOf(existing?.let { toMajorUnits(it.price) }.orEmpty()) }
    var listId by remember { mutableStateOf(existing?.listId ?: defaultList ?: NEW_LIST) }
    var newListName by remember { mutableStateOf("") }
    var priority by remember { mutableStateOf(existing?.priority ?: Priority.MEDIUM) }
    var category by remember { mutableStateOf(existing?.category ?: "Tech") }
    val links = remember { mutableStateListOf<String>().apply { addAll(existing?.links ?: emptyList()); if (isEmpty()) add("") } }
    var details by remember { mutableStateOf(existing?.details.orEmpty()) }
    var notes by remember { mutableStateOf(existing?.notes.orEmpty()) }
    var imageUrl by remember { mutableStateOf(existing?.imageUrl.orEmpty()) }
    var saving by remember { mutableStateOf(existing?.saving ?: false) }
    var private by remember { mutableStateOf(existing?.private ?: false) }
    var targetMonth by remember { mutableStateOf(existing?.targetMonth) }
    var image by remember { mutableStateOf<ImageChange>(ImageChange.Keep) }
    var preview by remember { mutableStateOf<Bitmap?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var listMenu by remember { mutableStateOf(false) }
    var monthMenu by remember { mutableStateOf(false) }
    val confirm = rememberConfirm()

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) scope.launch {
            val prepared = withContext(Dispatchers.IO) { runCatching { preparePhoto(context, uri) }.getOrNull() }
            if (prepared == null) error = "Couldn’t read that photo. Try another one."
            else {
                image = prepared.first
                preview = prepared.second
            }
        }
    }
    val currentUpload = existing?.takeIf { it.image.isNotEmpty() && image == ImageChange.Keep }?.let { actions.repo.imageUrl(it) }

    fun save() {
        error = null
        val cents = parseMoney(price)
        if (name.isBlank()) return run { error = "Give it a name." }
        if (cents <= 0) return run { error = "Add a price above zero." }
        val normalized = mutableListOf<String>()
        for (raw in links.map { it.trim() }.filter { it.isNotEmpty() }) {
            val link = normalizeLink(raw) ?: return run { error = "“$raw” doesn’t look like a web address." }
            if (link !in normalized) normalized += link
        }
        if (listId == NEW_LIST && newListName.isBlank()) return run { error = "Name the new list." }
        val url = imageUrl.trim()
        if (url.isNotEmpty() && !url.startsWith("http://", true) && !url.startsWith("https://", true)) return run { error = "The image URL should start with https://" }
        busy = true
        scope.launch {
            try {
                val list = if (listId == NEW_LIST) actions.repo.addList(newListName).id else listId
                actions.repo.saveItem(
                    existing?.id,
                    ItemDraft(
                        name = name.trim(), price = cents, listId = list, category = category, priority = priority,
                        targetMonth = targetMonth,
                        links = normalized, details = details.trim(), notes = notes.trim(), imageUrl = url,
                        saving = saving, private = private, image = image,
                    ),
                )
                actions.message(if (existing == null) "${name.trim()} added." else "Saved.")
                onClose()
            } catch (e: Throwable) {
                error = friendlyError(e)
            } finally {
                busy = false
            }
        }
    }

    Dialog(onDismissRequest = { if (!busy) onClose() }, properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        Surface(Modifier.fillMaxSize(), color = Palette.Paper) {
            Column(Modifier.fillMaxSize().safeDrawingPadding().imePadding()) {
                Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onClose, enabled = !busy) { Icon(Icons.Outlined.Close, "Close") }
                    Column(Modifier.weight(1f)) {
                        MiniLabel("Something you want")
                        Text(if (existing == null) "Add to your list" else "Edit details", style = MaterialTheme.typography.headlineSmall)
                    }
                    Button(onClick = ::save, enabled = !busy, colors = ButtonDefaults.buttonColors(containerColor = Palette.Forest), modifier = Modifier.padding(end = 8.dp)) {
                        if (busy) CircularProgressIndicator(Modifier.size(16.dp), color = Palette.OnForest, strokeWidth = 2.dp)
                        else Text(if (existing == null) "Add it" else "Save")
                    }
                }
                HorizontalDivider(color = Palette.Line)
                Column(
                    Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Column(Modifier.widthIn(max = 640.dp).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(18.dp)) {
                        error?.let {
                            Surface(color = Palette.OrangeSoft, shape = MaterialTheme.shapes.small) {
                                Text(it, color = Palette.OrangeInk, modifier = Modifier.fillMaxWidth().padding(12.dp))
                            }
                        }
                        OutlinedTextField(
                            value = name, onValueChange = { name = it.take(120) }, label = { Text("What is it?") },
                            placeholder = { Text("A good chair, a trip, a new camera…") }, singleLine = true,
                            textStyle = MaterialTheme.typography.titleLarge, modifier = Modifier.fillMaxWidth(),
                            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences, imeAction = ImeAction.Next),
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            OutlinedTextField(
                                value = price, onValueChange = { price = it.filter { c -> c.isDigit() || c == '.' } }, label = { Text("Price") },
                                prefix = { Text(currencySymbol(currency)) }, singleLine = true, modifier = Modifier.weight(1f),
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            )
                            ExposedDropdownMenuBox(listMenu, { listMenu = it }, Modifier.weight(1f)) {
                                OutlinedTextField(
                                    value = if (listId == NEW_LIST) "New list…" else data.lists.firstOrNull { it.id == listId }?.name.orEmpty(),
                                    onValueChange = {}, readOnly = true, label = { Text("List") },
                                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(listMenu) },
                                    modifier = Modifier.menuAnchor(MenuAnchorType.PrimaryNotEditable),
                                )
                                ExposedDropdownMenu(listMenu, { listMenu = false }) {
                                    data.lists.forEach { l -> DropdownMenuItem({ Text(l.name) }, { listId = l.id; listMenu = false }) }
                                    DropdownMenuItem({ Text("+ New list…") }, { listId = NEW_LIST; listMenu = false })
                                }
                            }
                        }
                        if (listId == NEW_LIST) {
                            OutlinedTextField(
                                value = newListName, onValueChange = { newListName = it.take(60) }, label = { Text("New list name") },
                                singleLine = true, modifier = Modifier.fillMaxWidth(),
                            )
                        }

                        Field("How much do you want it?") {
                            SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                                Priority.entries.forEachIndexed { i, p ->
                                    SegmentedButton(
                                        selected = priority == p, onClick = { priority = p }, icon = {},
                                        shape = SegmentedButtonDefaults.itemShape(i, Priority.entries.size),
                                        colors = SegmentedButtonDefaults.colors(activeContainerColor = Palette.CardBright, inactiveContainerColor = Palette.PaperDeep),
                                    ) { Text(p.label, maxLines = 1) }
                                }
                            }
                        }

                        Field("Photo", optional = true, icon = Icons.Outlined.AddPhotoAlternate) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Box(
                                    Modifier.size(92.dp).clip(RoundedCornerShape(16.dp)).background(Palette.Card)
                                        .border(1.dp, Palette.LineStrong, RoundedCornerShape(16.dp))
                                        .clickable { picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                                    contentAlignment = Alignment.Center,
                                ) {
                                    val bmp = preview
                                    when {
                                        bmp != null -> androidx.compose.foundation.Image(bmp.asImageBitmap(), null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                                        currentUpload != null -> AsyncImage(currentUpload, null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                                        image != ImageChange.Remove && imageUrl.startsWith("http") -> AsyncImage(imageUrl, null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                                        else -> Icon(Icons.Outlined.AddPhotoAlternate, null, tint = Palette.Muted)
                                    }
                                }
                                Spacer(Modifier.width(14.dp))
                                Column(Modifier.weight(1f)) {
                                    OutlinedButton(onClick = { picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }) {
                                        Text(if (preview != null || currentUpload != null) "Choose another" else "Choose a photo")
                                    }
                                    if (preview != null || currentUpload != null) {
                                        TextButton(onClick = {
                                            preview = null
                                            image = if (existing?.image?.isNotEmpty() == true) ImageChange.Remove else ImageChange.Keep
                                        }) { Text("Remove photo") }
                                    }
                                }
                            }
                            if (preview == null && currentUpload == null) {
                                Spacer(Modifier.height(10.dp))
                                OutlinedTextField(
                                    value = imageUrl, onValueChange = { imageUrl = it.trim() }, label = { Text("…or an image URL") },
                                    singleLine = true, modifier = Modifier.fillMaxWidth(),
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                                )
                            }
                        }

                        Field("Where to buy", optional = true, icon = Icons.Outlined.Link) {
                            links.forEachIndexed { i, link ->
                                val store = normalizeLink(link)?.let(::storeName)
                                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(bottom = 8.dp)) {
                                    OutlinedTextField(
                                        value = link, onValueChange = { links[i] = it.trim() },
                                        placeholder = { Text("https://www.amazon.com/…") }, singleLine = true,
                                        label = { Text("Store link ${i + 1}") },
                                        suffix = store?.let { { Pill(it) } },
                                        modifier = Modifier.weight(1f),
                                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                                    )
                                    if (links.size > 1 || link.isNotEmpty()) {
                                        IconButton(onClick = { if (links.size > 1) links.removeAt(i) else links[0] = "" }) { Icon(Icons.Outlined.Close, "Remove link ${i + 1}") }
                                    }
                                }
                            }
                            if (links.size < MAX_LINKS) {
                                TextButton(onClick = { links.add("") }) {
                                    Icon(Icons.Outlined.Add, null, Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text("Add another store")
                                }
                            }
                            Text("People with your gift link see these as buttons.", color = Palette.Muted, style = MaterialTheme.typography.bodySmall)
                        }

                        Field("Details for gift givers", optional = true, icon = Icons.Outlined.CardGiftcard) {
                            OutlinedTextField(
                                value = details, onValueChange = { details = it.take(500) },
                                placeholder = { Text("Size M, the green one, any edition is fine…") },
                                minLines = 2, modifier = Modifier.fillMaxWidth(),
                            )
                        }

                        Field("Category") {
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                CATEGORIES.forEach { c ->
                                    FilterChip(
                                        selected = category == c, onClick = { category = c }, label = { Text(c) },
                                        leadingIcon = { Icon(categoryIcon(c), null, Modifier.size(16.dp)) },
                                        colors = FilterChipDefaults.filterChipColors(selectedContainerColor = Palette.LimeSoft),
                                    )
                                }
                            }
                        }

                        Surface(shape = MaterialTheme.shapes.large, color = Palette.Card, border = BorderStroke(1.dp, Palette.Line)) {
                            Column {
                                SwitchRow(Icons.Outlined.Savings, "Saving for this", "Include it in your savings plan.", saving) { saving = it }
                                if (saving) {
                                    Box(Modifier.padding(start = 62.dp, end = 16.dp, bottom = 14.dp)) {
                                        ExposedDropdownMenuBox(monthMenu, { monthMenu = it }) {
                                            OutlinedTextField(
                                                value = targetMonth?.let { formatMonth(it, long = true) } ?: "No target month",
                                                onValueChange = {}, readOnly = true, label = { Text("Target month (optional)") },
                                                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(monthMenu) },
                                                modifier = Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable),
                                            )
                                            ExposedDropdownMenu(monthMenu, { monthMenu = false }) {
                                                DropdownMenuItem({ Text("No target month") }, { targetMonth = null; monthMenu = false })
                                                val start = currentMonthKey()
                                                val months = (0 until 60).map { addMonths(start, it) }
                                                val options = (listOfNotNull(targetMonth?.takeIf { it < start }) + months)
                                                options.forEach { m -> DropdownMenuItem({ Text(formatMonth(m, long = true)) }, { targetMonth = m; monthMenu = false }) }
                                            }
                                        }
                                    }
                                }
                                HorizontalDivider(color = Palette.Line)
                                SwitchRow(Icons.Outlined.Lock, "Keep private", "Never show it on a gift link.", private) { private = it }
                            }
                        }

                        Field("Private notes", optional = true, hint = "only you see these") {
                            OutlinedTextField(value = notes, onValueChange = { notes = it }, minLines = 2, modifier = Modifier.fillMaxWidth())
                        }

                        if (existing != null) {
                            TextButton(onClick = {
                                confirm.ask("Remove ${existing.name}?", "It and any savings logged for it will be deleted. This can’t be undone.", "Remove") {
                                    actions.run("Removed ${existing.name}.", after = { if (it) onClose() }) { actions.repo.deleteItem(existing.id) }
                                }
                            }) {
                                Icon(Icons.Outlined.Delete, null, tint = MaterialTheme.colorScheme.error, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Remove from my list", color = MaterialTheme.colorScheme.error)
                            }
                        }
                        Spacer(Modifier.height(24.dp))
                    }
                }
            }
        }
        confirm.Render()
    }
}

@Composable
private fun Field(
    label: String,
    optional: Boolean = false,
    hint: String? = null,
    icon: androidx.compose.ui.graphics.vector.ImageVector? = null,
    content: @Composable () -> Unit,
) {
    Column {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(bottom = 8.dp)) {
            if (icon != null) {
                Icon(icon, null, Modifier.size(15.dp), tint = Palette.InkSoft)
                Spacer(Modifier.width(6.dp))
            }
            Text(label, style = MaterialTheme.typography.labelLarge)
            if (optional || hint != null) {
                Spacer(Modifier.width(6.dp))
                Text(hint ?: "optional", style = MaterialTheme.typography.bodySmall, color = Palette.Muted)
            }
        }
        content()
    }
}

@Composable
private fun SwitchRow(icon: androidx.compose.ui.graphics.vector.ImageVector, title: String, body: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable { onChange(!checked) }.padding(16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(34.dp).clip(RoundedCornerShape(17.dp)).background(Palette.PaperDeep), contentAlignment = Alignment.Center) {
            Icon(icon, null, Modifier.size(18.dp), tint = Palette.Forest)
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleSmall)
            Text(body, style = MaterialTheme.typography.bodySmall, color = Palette.Muted)
        }
        Switch(checked, onChange, colors = SwitchDefaults.colors(checkedTrackColor = Palette.Forest))
    }
}

/** Reads a picked photo, scales it to at most 1600px and re-encodes it as JPEG (the server allows 5 MB). */
private fun preparePhoto(context: Context, uri: Uri): Pair<ImageChange.Upload, Bitmap> {
    val resolver = context.contentResolver
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    resolver.openInputStream(uri)!!.use { BitmapFactory.decodeStream(it, null, bounds) }
    var sample = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / (sample * 2) >= 1600) sample *= 2
    val decoded = resolver.openInputStream(uri)!!.use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample }) }!!
    val scale = 1600f / maxOf(decoded.width, decoded.height)
    val scaled = if (scale < 1f) Bitmap.createScaledBitmap(decoded, (decoded.width * scale).toInt(), (decoded.height * scale).toInt(), true) else decoded
    // Camera photos are often stored sideways with an EXIF note saying how to turn them.
    val degrees = runCatching {
        resolver.openInputStream(uri)!!.use {
            when (android.media.ExifInterface(it).getAttributeInt(android.media.ExifInterface.TAG_ORIENTATION, 1)) {
                android.media.ExifInterface.ORIENTATION_ROTATE_90 -> 90f
                android.media.ExifInterface.ORIENTATION_ROTATE_180 -> 180f
                android.media.ExifInterface.ORIENTATION_ROTATE_270 -> 270f
                else -> 0f
            }
        }
    }.getOrDefault(0f)
    val bitmap = if (degrees == 0f) scaled
        else Bitmap.createBitmap(scaled, 0, 0, scaled.width, scaled.height, android.graphics.Matrix().apply { postRotate(degrees) }, true)
    val out = ByteArrayOutputStream()
    bitmap.compress(Bitmap.CompressFormat.JPEG, 86, out)
    return ImageChange.Upload(out.toByteArray(), "photo.jpg", "image/jpeg") to bitmap
}
