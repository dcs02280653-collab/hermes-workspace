/**
 * Lightweight i18n — UI string translations for Hermes Workspace.
 * Add new languages by adding a locale map below.
 */

export type LocaleId =
  | 'en'
  | 'es'
  | 'fr'
  | 'de'
  | 'zh'
  | 'zh-TW'
  | 'ja'
  | 'ko'
  | 'pt'
  | 'ru'
  | 'ar'

const EN = {
  // Nav
  'nav.dashboard': 'Dashboard',
  'nav.dispatcher': 'Dispatcher',
  'nav.chat': 'Chat',
  'nav.files': 'Files',
  'nav.terminal': 'Terminal',
  'nav.jobs': 'Jobs',
  'nav.tasks': 'Tasks',
  'nav.memory': 'Memory',
  'nav.skills': 'Skills',
  'nav.profiles': 'Profiles',
  'nav.settings': 'Settings',
  'nav.search': 'Search',
  'nav.conductor': 'Conductor',
  'nav.operations': 'Operations',
  'nav.swarm': 'Swarm',
  'nav.mcp': 'MCP',
  'nav.mainSection': 'Main',
  'nav.knowledgeSection': 'Knowledge',
  'nav.newSession': 'New Session',
  'nav.openSidebar': 'Open Sidebar',
  'nav.closeSidebar': 'Close Sidebar',
  // Skills
  'skills.installed': 'Installed',
  'skills.marketplace': 'Marketplace',
  'skills.search': 'Search by name, tags, or description',
  'skills.noResults': 'No skills found',
  // Profiles
  'profiles.profiles': 'Profiles',
  'profiles.monitoring': 'Monitoring',
  // Tasks
  'tasks.title': 'Tasks',
  'tasks.newTask': 'New Task',
  'tasks.backlog': 'Backlog',
  'tasks.todo': 'Todo',
  'tasks.inProgress': 'In Progress',
  'tasks.review': 'Review',
  'tasks.done': 'Done',
  // Jobs
  'jobs.title': 'Jobs',
  'jobs.newJob': 'New Job',
  // Settings
  'settings.title': 'Settings',
  'settings.language': 'Language',
  'settings.languageDesc': 'Choose the display language for the workspace UI.',
  // Common
  'common.save': 'Save',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.search': 'Search',
  'common.loading': 'Loading...',
  'common.error': 'Error',
  'common.noData': 'No data',
  'common.reload': 'Reload',
  'common.close': 'Close',
  'common.back': 'Back',
  'common.next': 'Next',
  'common.finish': 'Finish',
  'common.dontShowAgain': "Don't show this again",
  'common.copy': 'Copy',
  'errorBoundary.title': 'Something went wrong',
  'errorBoundary.description':
    'The workspace encountered an unexpected issue. Reload to try again.',
  'mobile.prompt.title': 'Set up mobile access',
  'mobile.prompt.description':
    'Connect your phone to this Hermes Workspace instance in a few steps.',
  'mobile.prompt.action': 'Set up',
  'mobile.prompt.dismiss': 'Dismiss mobile setup prompt',
  'mobile.setup.title': 'Mobile Setup',
  'mobile.setup.stepDesktopTitle': 'Install Tailscale on your desktop',
  'mobile.setup.stepDesktopBody':
    'Install Tailscale on the machine running Hermes Workspace, then sign in.',
  'mobile.setup.openDownloads': 'Open Tailscale Downloads',
  'mobile.setup.stepBackendTitle': 'Keep your backend reachable',
  'mobile.setup.stepBackendBody':
    'Hermes Workspace can talk to any OpenAI-compatible backend on mobile too. Make sure both the workspace and backend stay reachable over Tailscale or your local network.',
  'mobile.setup.backendNote':
    'Enhanced Hermes Agent gateway APIs are optional. If core chat already works on desktop, mobile access mainly depends on network reachability.',
  'mobile.setup.stepPhoneTitle': 'Install Tailscale on your phone',
  'mobile.setup.stepPhoneBody':
    'Install Tailscale on iOS or Android and sign in with the same account.',
  'mobile.setup.iosApp': 'iOS App',
  'mobile.setup.androidApp': 'Android App',
  'mobile.setup.stepOpenTitle': 'Open Hermes Workspace on your phone',
  'mobile.setup.tailscaleUrlBody':
    'Your Tailscale address. Open this on your phone browser to use the same workspace.',
  'mobile.setup.lanUrlBody':
    'Your local network address. Your phone must be on the same WiFi.',
  'mobile.setup.localhostUrlBody':
    'Start Tailscale on this machine if you want a shareable address outside localhost.',
  'mobile.setup.closeLabel': 'Close mobile setup',
} as const

export type TranslationKey = keyof typeof EN
type LocaleTranslations = Record<TranslationKey, string>

const ES: LocaleTranslations = {
  'nav.dashboard': 'Panel',
  'nav.dispatcher': 'Dispatcher',
  'nav.chat': 'Chat',
  'nav.files': 'Archivos',
  'nav.terminal': 'Terminal',
  'nav.jobs': 'Trabajos',
  'nav.tasks': 'Tareas',
  'nav.memory': 'Memoria',
  'nav.skills': 'Habilidades',
  'nav.profiles': 'Perfiles',
  'nav.search': 'Search',
  'nav.conductor': 'Conductor',
  'nav.operations': 'Operations',
  'nav.swarm': 'Swarm',
  'nav.mcp': 'MCP',
  'nav.mainSection': 'Main',
  'nav.knowledgeSection': 'Knowledge',
  'nav.newSession': 'New Session',
  'nav.openSidebar': 'Open Sidebar',
  'nav.closeSidebar': 'Close Sidebar',
  'nav.settings': 'Configuración',
  'skills.installed': 'Instaladas',
  'skills.marketplace': 'Mercado',
  'skills.search': 'Buscar por nombre, etiquetas o descripción',
  'skills.noResults': 'No se encontraron habilidades',
  'profiles.profiles': 'Perfiles',
  'profiles.monitoring': 'Monitoreo',
  'tasks.title': 'Tareas',
  'tasks.newTask': 'Nueva Tarea',
  'tasks.backlog': 'Pendientes',
  'tasks.todo': 'Por Hacer',
  'tasks.inProgress': 'En Progreso',
  'tasks.review': 'Revisión',
  'tasks.done': 'Hecho',
  'jobs.title': 'Trabajos',
  'jobs.newJob': 'Nuevo Trabajo',
  'settings.title': 'Configuración',
  'settings.language': 'Idioma',
  'settings.languageDesc':
    'Elige el idioma de la interfaz del espacio de trabajo.',
  'common.save': 'Guardar',
  'common.cancel': 'Cancelar',
  'common.delete': 'Eliminar',
  'common.search': 'Buscar',
  'common.loading': 'Cargando...',
  'common.error': 'Error',
  'common.reload': 'Reload',
  'common.close': 'Close',
  'common.back': 'Back',
  'common.next': 'Next',
  'common.finish': 'Finish',
  'common.dontShowAgain': "Don't show this again",
  'common.copy': 'Copy',
  'errorBoundary.title': 'Something went wrong',
  'errorBoundary.description':
    'The workspace encountered an unexpected issue. Reload to try again.',
  'mobile.prompt.title': 'Set up mobile access',
  'mobile.prompt.description':
    'Connect your phone to this Hermes Workspace instance in a few steps.',
  'mobile.prompt.action': 'Set up',
  'mobile.prompt.dismiss': 'Dismiss mobile setup prompt',
  'mobile.setup.title': 'Mobile Setup',
  'mobile.setup.stepDesktopTitle': 'Install Tailscale on your desktop',
  'mobile.setup.stepDesktopBody':
    'Install Tailscale on the machine running Hermes Workspace, then sign in.',
  'mobile.setup.openDownloads': 'Open Tailscale Downloads',
  'mobile.setup.stepBackendTitle': 'Keep your backend reachable',
  'mobile.setup.stepBackendBody':
    'Hermes Workspace can talk to any OpenAI-compatible backend on mobile too. Make sure both the workspace and backend stay reachable over Tailscale or your local network.',
  'mobile.setup.backendNote':
    'Enhanced Hermes Agent gateway APIs are optional. If core chat already works on desktop, mobile access mainly depends on network reachability.',
  'mobile.setup.stepPhoneTitle': 'Install Tailscale on your phone',
  'mobile.setup.stepPhoneBody':
    'Install Tailscale on iOS or Android and sign in with the same account.',
  'mobile.setup.iosApp': 'iOS App',
  'mobile.setup.androidApp': 'Android App',
  'mobile.setup.stepOpenTitle': 'Open Hermes Workspace on your phone',
  'mobile.setup.tailscaleUrlBody':
    'Your Tailscale address. Open this on your phone browser to use the same workspace.',
  'mobile.setup.lanUrlBody':
    'Your local network address. Your phone must be on the same WiFi.',
  'mobile.setup.localhostUrlBody':
    'Start Tailscale on this machine if you want a shareable address outside localhost.',
  'mobile.setup.closeLabel': 'Close mobile setup',
  'common.noData': 'Sin datos',
}

const FR: LocaleTranslations = {
  'nav.dashboard': 'Tableau de bord',
  'nav.dispatcher': 'Dispatcher',
  'nav.chat': 'Chat',
  'nav.files': 'Fichiers',
  'nav.terminal': 'Terminal',
  'nav.jobs': 'Tâches planifiées',
  'nav.tasks': 'Tâches',
  'nav.memory': 'Mémoire',
  'nav.skills': 'Compétences',
  'nav.profiles': 'Profils',
  'nav.search': 'Search',
  'nav.conductor': 'Conductor',
  'nav.operations': 'Operations',
  'nav.swarm': 'Swarm',
  'nav.mcp': 'MCP',
  'nav.mainSection': 'Main',
  'nav.knowledgeSection': 'Knowledge',
  'nav.newSession': 'New Session',
  'nav.openSidebar': 'Open Sidebar',
  'nav.closeSidebar': 'Close Sidebar',
  'nav.settings': 'Paramètres',
  'skills.installed': 'Installées',
  'skills.marketplace': 'Marché',
  'skills.search': 'Rechercher par nom, tags ou description',
  'skills.noResults': 'Aucune compétence trouvée',
  'profiles.profiles': 'Profils',
  'profiles.monitoring': 'Surveillance',
  'tasks.title': 'Tâches',
  'tasks.newTask': 'Nouvelle Tâche',
  'tasks.backlog': 'En attente',
  'tasks.todo': 'À faire',
  'tasks.inProgress': 'En cours',
  'tasks.review': 'Révision',
  'tasks.done': 'Terminé',
  'jobs.title': 'Tâches planifiées',
  'jobs.newJob': 'Nouvelle tâche',
  'settings.title': 'Paramètres',
  'settings.language': 'Langue',
  'settings.languageDesc':
    "Choisissez la langue d'affichage de l'espace de travail.",
  'common.save': 'Enregistrer',
  'common.cancel': 'Annuler',
  'common.delete': 'Supprimer',
  'common.search': 'Rechercher',
  'common.loading': 'Chargement...',
  'common.error': 'Erreur',
  'common.reload': 'Reload',
  'common.close': 'Close',
  'common.back': 'Back',
  'common.next': 'Next',
  'common.finish': 'Finish',
  'common.dontShowAgain': "Don't show this again",
  'common.copy': 'Copy',
  'errorBoundary.title': 'Something went wrong',
  'errorBoundary.description':
    'The workspace encountered an unexpected issue. Reload to try again.',
  'mobile.prompt.title': 'Set up mobile access',
  'mobile.prompt.description':
    'Connect your phone to this Hermes Workspace instance in a few steps.',
  'mobile.prompt.action': 'Set up',
  'mobile.prompt.dismiss': 'Dismiss mobile setup prompt',
  'mobile.setup.title': 'Mobile Setup',
  'mobile.setup.stepDesktopTitle': 'Install Tailscale on your desktop',
  'mobile.setup.stepDesktopBody':
    'Install Tailscale on the machine running Hermes Workspace, then sign in.',
  'mobile.setup.openDownloads': 'Open Tailscale Downloads',
  'mobile.setup.stepBackendTitle': 'Keep your backend reachable',
  'mobile.setup.stepBackendBody':
    'Hermes Workspace can talk to any OpenAI-compatible backend on mobile too. Make sure both the workspace and backend stay reachable over Tailscale or your local network.',
  'mobile.setup.backendNote':
    'Enhanced Hermes Agent gateway APIs are optional. If core chat already works on desktop, mobile access mainly depends on network reachability.',
  'mobile.setup.stepPhoneTitle': 'Install Tailscale on your phone',
  'mobile.setup.stepPhoneBody':
    'Install Tailscale on iOS or Android and sign in with the same account.',
  'mobile.setup.iosApp': 'iOS App',
  'mobile.setup.androidApp': 'Android App',
  'mobile.setup.stepOpenTitle': 'Open Hermes Workspace on your phone',
  'mobile.setup.tailscaleUrlBody':
    'Your Tailscale address. Open this on your phone browser to use the same workspace.',
  'mobile.setup.lanUrlBody':
    'Your local network address. Your phone must be on the same WiFi.',
  'mobile.setup.localhostUrlBody':
    'Start Tailscale on this machine if you want a shareable address outside localhost.',
  'mobile.setup.closeLabel': 'Close mobile setup',
  'common.noData': 'Aucune donnée',
}

const ZH: LocaleTranslations = {
  'nav.dashboard': '总览',
  'nav.dispatcher': '调度台',
  'nav.chat': '对话',
  'nav.files': '文件',
  'nav.terminal': '终端',
  'nav.jobs': '自动任务',
  'nav.tasks': '任务',
  'nav.memory': '记忆',
  'nav.skills': '技能',
  'nav.profiles': '运行配置',
  'nav.settings': '设置',
  'nav.search': '搜索',
  'nav.conductor': '调度中心',
  'nav.operations': '执行台',
  'nav.swarm': '多智能体团队',
  'nav.mcp': 'MCP',
  'nav.mainSection': '工作台',
  'nav.knowledgeSection': '知识与能力',
  'nav.newSession': '新建对话',
  'nav.openSidebar': '展开侧边栏',
  'nav.closeSidebar': '收起侧边栏',
  'skills.installed': '已安装',
  'skills.marketplace': '技能商店',
  'skills.search': '按名称、标签或描述搜索',
  'skills.noResults': '未找到技能',
  'profiles.profiles': '运行配置',
  'profiles.monitoring': '监控',
  'tasks.title': '任务',
  'tasks.newTask': '新建任务',
  'tasks.backlog': '任务池',
  'tasks.todo': '待办',
  'tasks.inProgress': '进行中',
  'tasks.review': '待审核',
  'tasks.done': '已完成',
  'jobs.title': '自动任务',
  'jobs.newJob': '新建自动任务',
  'settings.title': '设置',
  'settings.language': '语言',
  'settings.languageDesc': '选择工作区界面显示语言。',
  'common.save': '保存',
  'common.cancel': '取消',
  'common.delete': '删除',
  'common.search': '搜索',
  'common.loading': '加载中...',
  'common.error': '错误',
  'common.noData': '暂无数据',
  'common.reload': '重新加载',
  'common.close': '关闭',
  'common.back': '上一步',
  'common.next': '下一步',
  'common.finish': '完成',
  'common.dontShowAgain': '不再提示',
  'common.copy': '复制',
  'errorBoundary.title': '界面遇到问题',
  'errorBoundary.description': '工作台出现了异常。可以重新加载后继续。',
  'mobile.prompt.title': '设置手机访问',
  'mobile.prompt.description': '几步把手机连接到当前 Hermes 工作台。',
  'mobile.prompt.action': '去设置',
  'mobile.prompt.dismiss': '关闭手机访问提示',
  'mobile.setup.title': '手机访问设置',
  'mobile.setup.stepDesktopTitle': '在电脑上安装 Tailscale',
  'mobile.setup.stepDesktopBody':
    '在运行 Hermes 工作台的电脑上安装 Tailscale，并登录账号。',
  'mobile.setup.openDownloads': '打开 Tailscale 下载页',
  'mobile.setup.stepBackendTitle': '确保后端服务可访问',
  'mobile.setup.stepBackendBody':
    '手机端也可以连接 OpenAI 兼容后端。请确保工作台和后端都能通过 Tailscale 或本地网络访问。',
  'mobile.setup.backendNote':
    '增强版 Hermes Agent 网关 API 是可选项。如果桌面端核心对话已经可用，手机访问主要取决于网络是否连通。',
  'mobile.setup.stepPhoneTitle': '在手机上安装 Tailscale',
  'mobile.setup.stepPhoneBody':
    '在 iOS 或 Android 上安装 Tailscale，并使用同一个账号登录。',
  'mobile.setup.iosApp': 'iOS 应用',
  'mobile.setup.androidApp': 'Android 应用',
  'mobile.setup.stepOpenTitle': '在手机上打开 Hermes 工作台',
  'mobile.setup.tailscaleUrlBody':
    '这是你的 Tailscale 地址。用手机浏览器打开即可访问同一个工作台。',
  'mobile.setup.lanUrlBody': '这是你的局域网地址。手机需要连接同一个 WiFi。',
  'mobile.setup.localhostUrlBody':
    '如果需要 localhost 之外的可访问地址，请先在这台电脑上启动 Tailscale。',
  'mobile.setup.closeLabel': '关闭手机访问设置',
}

const RU: LocaleTranslations = {
  'nav.dashboard': 'Панель',
  'nav.dispatcher': 'Dispatcher',
  'nav.chat': 'Чат',
  'nav.files': 'Файлы',
  'nav.terminal': 'Терминал',
  'nav.jobs': 'Задания',
  'nav.tasks': 'Задачи',
  'nav.memory': 'Память',
  'nav.skills': 'Навыки',
  'nav.profiles': 'Профили',
  'nav.search': 'Search',
  'nav.conductor': 'Conductor',
  'nav.operations': 'Operations',
  'nav.swarm': 'Swarm',
  'nav.mcp': 'MCP',
  'nav.mainSection': 'Main',
  'nav.knowledgeSection': 'Knowledge',
  'nav.newSession': 'New Session',
  'nav.openSidebar': 'Open Sidebar',
  'nav.closeSidebar': 'Close Sidebar',
  'nav.settings': 'Настройки',
  'skills.installed': 'Установленные',
  'skills.marketplace': 'Маркетплейс',
  'skills.search': 'Поиск по названию, тегам или описанию',
  'skills.noResults': 'Навыки не найдены',
  'profiles.profiles': 'Профили',
  'profiles.monitoring': 'Мониторинг',
  'tasks.title': 'Задачи',
  'tasks.newTask': 'Новая задача',
  'tasks.backlog': 'Бэклог',
  'tasks.todo': 'К выполнению',
  'tasks.inProgress': 'В работе',
  'tasks.review': 'Проверка',
  'tasks.done': 'Готово',
  'jobs.title': 'Задания',
  'jobs.newJob': 'Новое задание',
  'settings.title': 'Настройки',
  'settings.language': 'Язык',
  'settings.languageDesc': 'Выберите язык интерфейса рабочего пространства.',
  'common.save': 'Сохранить',
  'common.cancel': 'Отмена',
  'common.delete': 'Удалить',
  'common.search': 'Поиск',
  'common.loading': 'Загрузка...',
  'common.error': 'Ошибка',
  'common.reload': 'Reload',
  'common.close': 'Close',
  'common.back': 'Back',
  'common.next': 'Next',
  'common.finish': 'Finish',
  'common.dontShowAgain': "Don't show this again",
  'common.copy': 'Copy',
  'errorBoundary.title': 'Something went wrong',
  'errorBoundary.description':
    'The workspace encountered an unexpected issue. Reload to try again.',
  'mobile.prompt.title': 'Set up mobile access',
  'mobile.prompt.description':
    'Connect your phone to this Hermes Workspace instance in a few steps.',
  'mobile.prompt.action': 'Set up',
  'mobile.prompt.dismiss': 'Dismiss mobile setup prompt',
  'mobile.setup.title': 'Mobile Setup',
  'mobile.setup.stepDesktopTitle': 'Install Tailscale on your desktop',
  'mobile.setup.stepDesktopBody':
    'Install Tailscale on the machine running Hermes Workspace, then sign in.',
  'mobile.setup.openDownloads': 'Open Tailscale Downloads',
  'mobile.setup.stepBackendTitle': 'Keep your backend reachable',
  'mobile.setup.stepBackendBody':
    'Hermes Workspace can talk to any OpenAI-compatible backend on mobile too. Make sure both the workspace and backend stay reachable over Tailscale or your local network.',
  'mobile.setup.backendNote':
    'Enhanced Hermes Agent gateway APIs are optional. If core chat already works on desktop, mobile access mainly depends on network reachability.',
  'mobile.setup.stepPhoneTitle': 'Install Tailscale on your phone',
  'mobile.setup.stepPhoneBody':
    'Install Tailscale on iOS or Android and sign in with the same account.',
  'mobile.setup.iosApp': 'iOS App',
  'mobile.setup.androidApp': 'Android App',
  'mobile.setup.stepOpenTitle': 'Open Hermes Workspace on your phone',
  'mobile.setup.tailscaleUrlBody':
    'Your Tailscale address. Open this on your phone browser to use the same workspace.',
  'mobile.setup.lanUrlBody':
    'Your local network address. Your phone must be on the same WiFi.',
  'mobile.setup.localhostUrlBody':
    'Start Tailscale on this machine if you want a shareable address outside localhost.',
  'mobile.setup.closeLabel': 'Close mobile setup',
  'common.noData': 'Нет данных',
}

const ZH_TW: LocaleTranslations = {
  'nav.dashboard': '儀表板',
  'nav.dispatcher': '調度台',
  'nav.chat': '聊天',
  'nav.files': '檔案',
  'nav.terminal': '終端機',
  'nav.jobs': '工作',
  'nav.tasks': '任務',
  'nav.memory': '記憶體',
  'nav.skills': '技能',
  'nav.profiles': '個人資料',
  'nav.search': 'Search',
  'nav.conductor': 'Conductor',
  'nav.operations': 'Operations',
  'nav.swarm': 'Swarm',
  'nav.mcp': 'MCP',
  'nav.mainSection': 'Main',
  'nav.knowledgeSection': 'Knowledge',
  'nav.newSession': 'New Session',
  'nav.openSidebar': 'Open Sidebar',
  'nav.closeSidebar': 'Close Sidebar',
  'nav.settings': '設定',
  'skills.installed': '已安裝',
  'skills.marketplace': '市集',
  'skills.search': '依名稱、標籤或描述搜尋',
  'skills.noResults': '找不到技能',
  'profiles.profiles': '個人資料',
  'profiles.monitoring': '監控',
  'tasks.title': '任務',
  'tasks.newTask': '新增任務',
  'tasks.backlog': '待辦清單',
  'tasks.todo': '待處理',
  'tasks.inProgress': '進行中',
  'tasks.review': '審查',
  'tasks.done': '完成',
  'jobs.title': '工作',
  'jobs.newJob': '新增工作',
  'settings.title': '設定',
  'settings.language': '語言',
  'settings.languageDesc': '選擇工作區介面的顯示語言。',
  'common.save': '儲存',
  'common.cancel': '取消',
  'common.delete': '刪除',
  'common.search': '搜尋',
  'common.loading': '載入中...',
  'common.error': '錯誤',
  'common.reload': 'Reload',
  'common.close': 'Close',
  'common.back': 'Back',
  'common.next': 'Next',
  'common.finish': 'Finish',
  'common.dontShowAgain': "Don't show this again",
  'common.copy': 'Copy',
  'errorBoundary.title': 'Something went wrong',
  'errorBoundary.description':
    'The workspace encountered an unexpected issue. Reload to try again.',
  'mobile.prompt.title': 'Set up mobile access',
  'mobile.prompt.description':
    'Connect your phone to this Hermes Workspace instance in a few steps.',
  'mobile.prompt.action': 'Set up',
  'mobile.prompt.dismiss': 'Dismiss mobile setup prompt',
  'mobile.setup.title': 'Mobile Setup',
  'mobile.setup.stepDesktopTitle': 'Install Tailscale on your desktop',
  'mobile.setup.stepDesktopBody':
    'Install Tailscale on the machine running Hermes Workspace, then sign in.',
  'mobile.setup.openDownloads': 'Open Tailscale Downloads',
  'mobile.setup.stepBackendTitle': 'Keep your backend reachable',
  'mobile.setup.stepBackendBody':
    'Hermes Workspace can talk to any OpenAI-compatible backend on mobile too. Make sure both the workspace and backend stay reachable over Tailscale or your local network.',
  'mobile.setup.backendNote':
    'Enhanced Hermes Agent gateway APIs are optional. If core chat already works on desktop, mobile access mainly depends on network reachability.',
  'mobile.setup.stepPhoneTitle': 'Install Tailscale on your phone',
  'mobile.setup.stepPhoneBody':
    'Install Tailscale on iOS or Android and sign in with the same account.',
  'mobile.setup.iosApp': 'iOS App',
  'mobile.setup.androidApp': 'Android App',
  'mobile.setup.stepOpenTitle': 'Open Hermes Workspace on your phone',
  'mobile.setup.tailscaleUrlBody':
    'Your Tailscale address. Open this on your phone browser to use the same workspace.',
  'mobile.setup.lanUrlBody':
    'Your local network address. Your phone must be on the same WiFi.',
  'mobile.setup.localhostUrlBody':
    'Start Tailscale on this machine if you want a shareable address outside localhost.',
  'mobile.setup.closeLabel': 'Close mobile setup',
  'common.noData': '無資料',
}

const JA: LocaleTranslations = {
  'nav.dashboard': 'ダッシュボード',
  'nav.dispatcher': 'Dispatcher',
  'nav.chat': 'チャット',
  'nav.files': 'ファイル',
  'nav.terminal': 'ターミナル',
  'nav.jobs': 'ジョブ',
  'nav.tasks': 'タスク',
  'nav.memory': 'メモリ',
  'nav.skills': 'スキル',
  'nav.profiles': 'プロフィール',
  'nav.search': 'Search',
  'nav.conductor': 'Conductor',
  'nav.operations': 'Operations',
  'nav.swarm': 'Swarm',
  'nav.mcp': 'MCP',
  'nav.mainSection': 'Main',
  'nav.knowledgeSection': 'Knowledge',
  'nav.newSession': 'New Session',
  'nav.openSidebar': 'Open Sidebar',
  'nav.closeSidebar': 'Close Sidebar',
  'nav.settings': '設定',
  'skills.installed': 'インストール済み',
  'skills.marketplace': 'マーケットプレイス',
  'skills.search': '名前・タグ・説明で検索',
  'skills.noResults': 'スキルが見つかりません',
  'profiles.profiles': 'プロフィール',
  'profiles.monitoring': 'モニタリング',
  'tasks.title': 'タスク',
  'tasks.newTask': '新しいタスク',
  'tasks.backlog': 'バックログ',
  'tasks.todo': '未着手',
  'tasks.inProgress': '進行中',
  'tasks.review': 'レビュー',
  'tasks.done': '完了',
  'jobs.title': 'ジョブ',
  'jobs.newJob': '新しいジョブ',
  'settings.title': '設定',
  'settings.language': '言語',
  'settings.languageDesc': 'ワークスペースUIの表示言語を選択します。',
  'common.save': '保存',
  'common.cancel': 'キャンセル',
  'common.delete': '削除',
  'common.search': '検索',
  'common.loading': '読み込み中...',
  'common.error': 'エラー',
  'common.reload': 'Reload',
  'common.close': 'Close',
  'common.back': 'Back',
  'common.next': 'Next',
  'common.finish': 'Finish',
  'common.dontShowAgain': "Don't show this again",
  'common.copy': 'Copy',
  'errorBoundary.title': 'Something went wrong',
  'errorBoundary.description':
    'The workspace encountered an unexpected issue. Reload to try again.',
  'mobile.prompt.title': 'Set up mobile access',
  'mobile.prompt.description':
    'Connect your phone to this Hermes Workspace instance in a few steps.',
  'mobile.prompt.action': 'Set up',
  'mobile.prompt.dismiss': 'Dismiss mobile setup prompt',
  'mobile.setup.title': 'Mobile Setup',
  'mobile.setup.stepDesktopTitle': 'Install Tailscale on your desktop',
  'mobile.setup.stepDesktopBody':
    'Install Tailscale on the machine running Hermes Workspace, then sign in.',
  'mobile.setup.openDownloads': 'Open Tailscale Downloads',
  'mobile.setup.stepBackendTitle': 'Keep your backend reachable',
  'mobile.setup.stepBackendBody':
    'Hermes Workspace can talk to any OpenAI-compatible backend on mobile too. Make sure both the workspace and backend stay reachable over Tailscale or your local network.',
  'mobile.setup.backendNote':
    'Enhanced Hermes Agent gateway APIs are optional. If core chat already works on desktop, mobile access mainly depends on network reachability.',
  'mobile.setup.stepPhoneTitle': 'Install Tailscale on your phone',
  'mobile.setup.stepPhoneBody':
    'Install Tailscale on iOS or Android and sign in with the same account.',
  'mobile.setup.iosApp': 'iOS App',
  'mobile.setup.androidApp': 'Android App',
  'mobile.setup.stepOpenTitle': 'Open Hermes Workspace on your phone',
  'mobile.setup.tailscaleUrlBody':
    'Your Tailscale address. Open this on your phone browser to use the same workspace.',
  'mobile.setup.lanUrlBody':
    'Your local network address. Your phone must be on the same WiFi.',
  'mobile.setup.localhostUrlBody':
    'Start Tailscale on this machine if you want a shareable address outside localhost.',
  'mobile.setup.closeLabel': 'Close mobile setup',
  'common.noData': 'データなし',
}

const LOCALES: Record<LocaleId, LocaleTranslations> = {
  en: EN,
  es: ES,
  fr: FR,
  de: EN,
  zh: ZH,
  'zh-TW': ZH_TW,
  ja: JA,
  ko: EN,
  pt: EN,
  ru: RU,
  ar: EN,
}

export const LOCALE_LABELS: Record<LocaleId, string> = {
  en: 'English',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  zh: '中文（简体）',
  'zh-TW': '繁體中文',
  ja: '日本語',
  ko: '한국어',
  pt: 'Português',
  ru: 'Русский',
  ar: 'العربية',
}

const STORAGE_KEY = 'hermes-workspace-locale'

export function getLocale(): LocaleId {
  if (typeof window === 'undefined') return 'en'
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored && stored in LOCALES) return stored as LocaleId
  const full = navigator.language
  if (full in LOCALES) return full as LocaleId
  const lang = full.split('-')[0]
  if (lang in LOCALES) return lang as LocaleId
  return 'en'
}

export function setLocale(id: LocaleId): void {
  localStorage.setItem(STORAGE_KEY, id)
  window.dispatchEvent(new CustomEvent('locale-change', { detail: id }))
}

export function t(key: TranslationKey): string {
  const locale = getLocale()
  return LOCALES[locale]?.[key] ?? LOCALES.en[key] ?? key
}
