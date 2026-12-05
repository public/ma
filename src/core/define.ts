/* Registration is separate from the classes, so an app can subclass a component and register it
   under its own name, or register into a scoped registry. define() skips a tag already taken. */
export function define<T extends CustomElementConstructor>(tag: string, cls: T, registry: CustomElementRegistry = customElements): T {
  if (!registry.get(tag)) registry.define(tag, cls);
  return cls;
}
