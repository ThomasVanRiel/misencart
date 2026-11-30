/**
 * Large-screen layout (M7): top navigation, three-column week, check in a side panel.
 * The phone layout is the reference; this only adds room. False during SSR.
 */
import { MediaQuery } from 'svelte/reactivity';

export const WIDE_QUERY = 'min-width: 1100px';

export const wide = new MediaQuery(WIDE_QUERY, false);
