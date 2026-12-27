# The way in, for the browser tests: waits until the game is loaded, gives a name on the first screen (keeps the one that is there), goes on to the menu
def enter(pg, name=None, wait=50000):
    pg.wait_for_function('window.__fr && window.__fr.load && window.__fr.shown', timeout=wait)
    if pg.evaluate('__fr.shown') != 'who': return
    box = pg.locator('#name')
    if name or not box.input_value(): box.fill(name or 'ლაშა')
    box.press('Enter'); pg.wait_for_function('__fr.shown === "menu"')
