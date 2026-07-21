import 'fake-indexeddb/auto'

// jsdom doesn't implement scrollIntoView
Element.prototype.scrollIntoView = () => {}
