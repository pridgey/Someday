package com.pridgey.someday

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.pridgey.someday.data.SomedayRepository
import com.pridgey.someday.data.Updater
import com.pridgey.someday.ui.SomedayApp

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val app = application as SomedayApplication
        setContent { SomedayApp(app.repository, app.updater) }
    }
}

/** Holds the repository so it outlives activity recreation (folding and unfolding). */
class SomedayApplication : android.app.Application() {
    val repository by lazy { SomedayRepository(this) }
    val updater by lazy { Updater(this) }
}
