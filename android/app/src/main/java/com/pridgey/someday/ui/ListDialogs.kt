package com.pridgey.someday.ui

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.pridgey.someday.data.AppData
import com.pridgey.someday.data.WantList
import com.pridgey.someday.data.plural

/** Create or rename a list. */
@Composable
fun ListNameDialog(title: String, confirm: String, initial: String, onDismiss: () -> Unit, onSave: (String) -> Unit) {
    var name by remember { mutableStateOf(initial) }
    var error by remember { mutableStateOf<String?>(null) }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Palette.CardBright,
        title = { Text(title, style = MaterialTheme.typography.headlineSmall) },
        text = {
            OutlinedTextField(
                value = name,
                onValueChange = { name = it.take(60); error = null },
                label = { Text("List name") },
                placeholder = { Text("Kitchen, Books, Big purchases…") },
                singleLine = true,
                isError = error != null,
                supportingText = error?.let { { Text(it) } },
                modifier = Modifier.fillMaxWidth(),
            )
        },
        confirmButton = {
            TextButton(onClick = { if (name.isBlank()) error = "Give the list a name." else onSave(name) }) { Text(confirm) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

/** Deleting a list moves its items to another list first. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DeleteListDialog(list: WantList, data: AppData, onDismiss: () -> Unit) {
    val actions = LocalActions.current
    val others = data.lists.filter { it.id != list.id }
    val count = data.items.count { it.listId == list.id }
    var moveTo by remember { mutableStateOf(others.firstOrNull()?.id) }
    var expanded by remember { mutableStateOf(false) }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Palette.CardBright,
        title = { Text(if (others.isEmpty()) "This is your only list" else "Delete ${list.name}?", style = MaterialTheme.typography.headlineSmall) },
        text = {
            Column {
                if (others.isEmpty()) {
                    Text("Every item needs a list. Make another list first, then you can delete this one.", color = Palette.InkSoft)
                } else {
                    Text(
                        if (count == 0) "It’s empty, so nothing else changes."
                        else "Its ${plural(count, "item")} will move to another list first. Nothing else is deleted.",
                        color = Palette.InkSoft,
                    )
                    if (count > 0) {
                        Spacer(Modifier.height(14.dp))
                        ExposedDropdownMenuBox(expanded, { expanded = it }) {
                            OutlinedTextField(
                                value = others.firstOrNull { it.id == moveTo }?.name.orEmpty(),
                                onValueChange = {},
                                readOnly = true,
                                label = { Text("Move items to") },
                                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded) },
                                modifier = Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable),
                            )
                            ExposedDropdownMenu(expanded, { expanded = false }) {
                                others.forEach { l -> DropdownMenuItem({ Text(l.name) }, { moveTo = l.id; expanded = false }) }
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            if (others.isNotEmpty()) {
                TextButton(onClick = {
                    val target = moveTo ?: return@TextButton
                    actions.run("${list.name} deleted.", after = { if (it) onDismiss() }) {
                        actions.repo.deleteList(list.id, target)
                        if (actions.wantsList == list.id) actions.wantsList = null
                    }
                }) { Text("Delete list", color = MaterialTheme.colorScheme.error) }
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text(if (others.isEmpty()) "OK" else "Cancel") } },
    )
}
