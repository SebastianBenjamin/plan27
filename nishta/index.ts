import 'expo-router/entry';
import { AppRegistry } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { onAnswer } from './src/core/nudge';
import { onAnswer as answer, onWidget } from './src/widgets/android';
import { QuickWindow } from './src/widgets/QuickWindow';
registerWidgetTaskHandler(onWidget);
onAnswer(answer);
AppRegistry.registerComponent('QuickAdd', () => QuickWindow);
