"""Check offline document and print exports."""
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET
from playwright.sync_api import sync_playwright

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'


def check_word(page, pictures):
    with page.expect_download() as download:
        page.click('#word')
    with ZipFile(download.value.path()) as package:
        assert len([n for n in package.namelist() if n.endswith('.png')]) == pictures
        styles = ET.fromstring(package.read('word/styles.xml'))
        for font in styles.iter(W+'rFonts'):
            assert font.get(W+'ascii') == 'Times New Roman' and font.get(W+'eastAsia') == '宋体'
        assert all(c.get(W+'val') == '000000' for c in styles.iter(W+'color'))
        doc = ET.fromstring(package.read('word/document.xml'))
        for table in doc.iter(W+'tbl'):
            borders = table.find('.//'+W+'tblBorders')
            assert [b.tag for b in borders if b.get(W+'val') == 'single'] == [W+'top', W+'bottom']
            assert table.find('.//'+W+'tr').find('.//'+W+'tcBorders/'+W+'bottom') is not None
        return ''.join(doc.itertext())


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(Path('MonteCarlo.html').resolve().as_uri())
    page.click('#outputTab')
    page.wait_for_selector('#summary tr')
    assert check_word(page, 14).count('的敏感性分析结果') == 7
    page.evaluate("""set({title:'A & B',method:'mc',seed:0,n:1000,rows:[
      {id:'X',name:'输入',kind:'uniform',p:[-1,1],out:false},
      {id:'A',name:'中间项',kind:'expr',expr:'-2*X',out:false},
      {id:'B',name:'结果',kind:'expr',expr:'A*A',out:true},
      {id:'C',name:'常数',kind:'expr',expr:'A-A',out:false}
    ]}); run()""")
    page.wait_for_selector('#summary tr')
    assert page.locator('#summary tr').count() == 1
    page.select_option('#metric', 'eta')
    text = check_word(page, 5)
    assert '中间项' in text and '输出为常量' in text and 'η² 分组相关比' in text
    assert text.count('的敏感性分析结果') == 2
    page.check('#showAll')
    assert page.locator('#summary tr').count() == 3
    page.select_option('#pick', 'A')
    assert page.locator('#output').input_value() == 'A'
    page.evaluate("window.dispatchEvent(new Event('beforeprint'))")
    assert page.locator('#printPaper figure').count() == 5
    page.evaluate("window.dispatchEvent(new Event('afterprint'))")
    page.fill('#seed', '7')
    assert page.is_disabled('#word') and page.is_disabled('#print')
    assert not errors, errors
    browser.close()
print('Report OK')
