package com.pridgey.someday.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.pridgey.someday.data.AppData
import com.pridgey.someday.data.currencySymbol
import com.pridgey.someday.data.formatDate
import com.pridgey.someday.data.formatMoney
import com.pridgey.someday.data.friendlyError
import com.pridgey.someday.data.parseMoney
import com.pridgey.someday.data.savingsForItem
import com.pridgey.someday.data.todayIso
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import kotlinx.coroutines.launch

/** Log money put aside for one thing you're saving for. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SavingSheet(initialItemId: String?, data: AppData, onClose: () -> Unit) {
    val actions = LocalActions.current
    val scope = rememberCoroutineScope()
    val sheet = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val currency = data.settings.currency
    // Things you're saving for, plus the one asked for (adding savings switches saving on).
    val choices = data.items.filter { it.isSavingFor || (it.id == initialItemId && it.isOpen) }
    var itemId by remember { mutableStateOf(initialItemId ?: choices.firstOrNull()?.id) }
    var amount by remember { mutableStateOf("") }
    var date by remember { mutableStateOf(todayIso()) }
    var note by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var itemMenu by remember { mutableStateOf(false) }
    var datePicker by remember { mutableStateOf(false) }
    val item = data.items.firstOrNull { it.id == itemId }

    fun close() {
        scope.launch { sheet.hide() }.invokeOnCompletion { onClose() }
    }

    fun save() {
        error = null
        val cents = parseMoney(amount)
        val id = itemId ?: return run { error = "Choose what it’s for." }
        if (cents <= 0) return run { error = "Add an amount above zero." }
        if (date > todayIso()) return run { error = "Savings can’t be in the future." }
        busy = true
        scope.launch {
            try {
                actions.repo.addSaving(id, cents, date, note.trim())
                actions.message("${formatMoney(cents, currency)} set aside for ${item?.name}.")
                close()
            } catch (e: Throwable) {
                error = friendlyError(e)
            } finally {
                busy = false
            }
        }
    }

    ModalBottomSheet(onDismissRequest = onClose, sheetState = sheet, containerColor = Palette.Paper) {
        Column(
            Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).imePadding().navigationBarsPadding().padding(horizontal = 22.dp).padding(bottom = 22.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            MiniLabel("A little win")
            Text("Add savings", style = MaterialTheme.typography.headlineMedium)
            if (choices.isEmpty()) {
                Text("You’re not saving for anything yet. Switch on “Saving for this” on a want first.", color = Palette.InkSoft)
                TextButton(onClick = { close(); actions.openList(null) }) { Text("Go to your wants") }
                return@Column
            }
            ExposedDropdownMenuBox(itemMenu, { itemMenu = it }) {
                OutlinedTextField(
                    value = item?.name.orEmpty(), onValueChange = {}, readOnly = true, label = { Text("For") },
                    supportingText = item?.let { { Text("${formatMoney(savingsForItem(data.savings, it.id), currency)} of ${formatMoney(it.price, currency)} saved") } },
                    trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(itemMenu) },
                    modifier = Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable),
                )
                ExposedDropdownMenu(itemMenu, { itemMenu = false }) {
                    choices.forEach { c -> DropdownMenuItem({ Text(c.name) }, { itemId = c.id; itemMenu = false }) }
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    value = amount, onValueChange = { amount = it.filter { c -> c.isDigit() || c == '.' } },
                    label = { Text("Amount") }, prefix = { Text(currencySymbol(currency)) }, singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.weight(1f),
                )
                OutlinedTextField(
                    value = formatDate(date), onValueChange = {}, readOnly = true, label = { Text("Date") },
                    modifier = Modifier.weight(1f),
                    trailingIcon = { TextButton(onClick = { datePicker = true }) { Text("Change") } },
                )
            }
            OutlinedTextField(
                value = note, onValueChange = { note = it.take(200) }, label = { Text("Note (optional)") },
                placeholder = { Text("Skipped takeout, birthday money…") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
            )
            error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            Button(
                onClick = ::save, enabled = !busy, modifier = Modifier.fillMaxWidth().height(50.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Palette.Forest),
            ) {
                if (busy) CircularProgressIndicator(Modifier.size(18.dp), color = Palette.OnForest, strokeWidth = 2.dp)
                else Text("Add to savings")
            }
            Spacer(Modifier.height(4.dp))
        }
    }

    if (datePicker) {
        val today = LocalDate.now()
        val state = rememberDatePickerState(
            initialSelectedDateMillis = LocalDate.parse(date).atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli(),
            yearRange = 2000..today.year,
        )
        DatePickerDialog(
            onDismissRequest = { datePicker = false },
            confirmButton = {
                TextButton(onClick = {
                    state.selectedDateMillis?.let { date = Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate().coerceAtMost(today).toString() }
                    datePicker = false
                }) { Text("OK") }
            },
            dismissButton = { TextButton(onClick = { datePicker = false }) { Text("Cancel") } },
        ) { DatePicker(state) }
    }
}
