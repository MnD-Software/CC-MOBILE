from sqlalchemy.orm import Session
from test_pesapal import system
from test_logistics import actor
from app.commerce_models import AppProduct

def test_custom_category_hidden_until_operator_enables_it(system):
    s=system; c=s['client']
    with Session(s['engine']) as db:
        product=db.get(AppProduct,12)
        product.payload={**product.payload,'categories':[{'id':702,'name':'Custom Cakes','slug':'custom-cakes'}]}
        db.commit()
    assert c.get('/v1/catalogue/products').json()==[]
    assert c.get('/v1/catalogue/categories').json()==[]
    assert c.get('/v1/catalogue/products?include=12').json()==[]
    assert c.post("/v1/app-checkout/quote",json=s["payload"]).status_code==409
    assert c.put('/v1/admin/app-categories/702',json={'enabled':True,'revision':0}).status_code==403
    actor()
    items=c.get('/v1/admin/app-categories').json()
    assert items[0]['enabled'] is False
    path='/v1/admin/app-categories/702'
    assert c.put(path,json={'enabled':True,'revision':0}).status_code==200
    assert len(c.get('/v1/catalogue/products').json())==1
    assert c.put(path,json={'enabled':False,'revision':0}).status_code==409
    assert c.put(path,json={'enabled':False,'revision':1}).status_code==200
    assert c.get('/v1/catalogue/products').json()==[]


def test_retired_christmas_log_is_not_browsable_or_orderable(system):
    s=system; c=s['client']
    with Session(s['engine']) as db:
        product=db.get(AppProduct,12)
        product.slug='christmas-themed-log-cake'
        product.payload={**product.payload,'slug':product.slug,'name':'Christmas Themed Log Cake'}
        db.commit()
    for query in ('','?include=12','?search=christmas','?slug=christmas-themed-log-cake'):
        assert c.get('/v1/catalogue/products'+query).json()==[]
    assert c.get('/v1/experience/home').json()['products']==[]
    assert c.post('/v1/app-checkout/quote',json=s['payload']).status_code==409
    with Session(s['engine']) as db:
        product=db.get(AppProduct,12)
        assert product.enabled is True
        assert product.payload['name']=='Christmas Themed Log Cake'
        product.slug='chocolate-log-cake'
        product.payload={**product.payload,'slug':product.slug,'name':'Chocolate Log Cake'}
        db.commit()
    assert len(c.get('/v1/catalogue/products').json())==1

def test_themed_cakes_browse_under_custom_and_respect_operator_visibility(system):
    from app.preparation import custom_cake
    client = system["client"]
    with Session(system["engine"]) as db:
        cake = db.get(AppProduct, 12)
        cake.payload = {**cake.payload, "categories": [{"id": 266, "name": "Spiderman",
                        "link": "https://cakecity.co.ke/product-category/custom-cakes/birthday-cakes/spiderman/"}]}
        assert custom_cake(cake)
        db.commit()
    result = client.get("/v1/catalogue/products?category=123").json()
    assert len(result) == 1 and [c["id"] for c in result[0]["categories"]] == [266, 123]
    actor()
    assert client.put("/v1/admin/app-categories/123", json={"enabled":False,"revision":0}).is_success
    assert not client.get("/v1/catalogue/products?category=266").json()
