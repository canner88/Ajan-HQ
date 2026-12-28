export function avatarForAgent(agent,fallback,available){const chosen=agent?.profile?.avatar;return typeof chosen==='string'&&available.includes(chosen)?chosen:fallback;}
